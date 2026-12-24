package rankings

import (
	"context"
	"slices"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// gatedTMDB counts discover page fetches and holds each one until released,
// so concurrent misses overlap. TMDB says it has three pages.
type gatedTMDB struct {
	calls   atomic.Int32
	release chan struct{}
}

const gatedPages = 3

func (g *gatedTMDB) TMDBRequest(_ context.Context, _, endpoint string, _ any) (map[string]any, error) {
	g.calls.Add(1)
	<-g.release
	results := []any{}
	if strings.Contains(endpoint, "page=1&") {
		results = append(results, map[string]any{"id": float64(238), "title": "The Godfather", "vote_average": 8.7, "vote_count": float64(20000)})
	}
	return map[string]any{"total_pages": float64(gatedPages), "results": results}, nil
}

func TestTop_ConcurrentMissesShareOneFetch(t *testing.T) {
	tmdb := &gatedTMDB{release: make(chan struct{})}
	svc := NewService(tmdb, nil)

	var wg sync.WaitGroup
	for range 5 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			got, err := svc.Movies(context.Background(), 1, true)
			if err != nil {
				t.Errorf("Movies: %v", err)
				return
			}
			if len(got) != 1 {
				t.Errorf("got %d rankings, want 1", len(got))
			}
		}()
	}
	// Let every caller miss the cache before the first fetch returns. A late
	// caller finds the cached list instead, so the count holds either way.
	time.Sleep(50 * time.Millisecond)
	close(tmdb.release)
	wg.Wait()

	if n := tmdb.calls.Load(); n != gatedPages {
		t.Errorf("TMDB page fetches = %d, want %d (one set)", n, gatedPages)
	}
}

// poolTMDB serves one fixed pool on page 1 and nothing after, recording the
// endpoints asked for.
type poolTMDB struct {
	mu        sync.Mutex
	endpoints []string
	pool      []any
}

func (p *poolTMDB) TMDBRequest(_ context.Context, _, endpoint string, _ any) (map[string]any, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.endpoints = append(p.endpoints, endpoint)
	if len(p.endpoints) == 1 {
		return map[string]any{"results": p.pool}, nil
	}
	return map[string]any{"results": []any{}}, nil
}

func film(id int, title string, avg float64, votes int, genres ...int) map[string]any {
	g := make([]any, len(genres))
	for i, x := range genres {
		g[i] = float64(x)
	}
	return map[string]any{
		"id": float64(id), "title": title, "name": title,
		"vote_average": avg, "vote_count": float64(votes), "genre_ids": g,
	}
}

func TestMovies_WeightsByVotesAndDropsThinOnes(t *testing.T) {
	tmdb := &poolTMDB{pool: []any{
		film(1, "Brand new and loved", 9.0, 40),
		film(2, "Small hit", 8.9, 2100),
		film(3, "Fine film", 7.6, 9000),
		film(238, "The Godfather", 8.7, 20000),
		film(4, "Middling", 7.0, 5000),
	}}
	got, err := NewService(tmdb, nil).Movies(context.Background(), 1, true)
	if err != nil {
		t.Fatalf("Movies: %v", err)
	}
	for _, r := range got {
		if r.TMDBID == 1 {
			t.Errorf("a 9.0 with 40 votes is listed at #%d", r.Rank)
		}
	}
	if len(got) == 0 || got[0].TMDBID != 238 {
		t.Fatalf("first = %+v, want The Godfather", got)
	}
	if got[0].Rank != 1 || got[0].Score != 8.7 {
		t.Errorf("first = rank %d score %v, want rank 1 and TMDB's own 8.7", got[0].Rank, got[0].Score)
	}
	if !strings.HasPrefix(tmdb.endpoints[0], "/discover/movie?") {
		t.Errorf("first endpoint = %q, want TMDB's discover list", tmdb.endpoints[0])
	}
}

func TestTV_LeavesOutTalkAndThinShows(t *testing.T) {
	tmdb := &poolTMDB{pool: []any{
		film(10, "A talk show", 8.9, 3000, 10767),
		film(11, "Breaking Bad", 8.9, 15000, 18, 80),
		film(12, "Niche gem", 8.8, 120, 18),
	}}
	got, err := NewService(tmdb, nil).TV(context.Background(), 1, true)
	if err != nil {
		t.Fatalf("TV: %v", err)
	}
	if len(got) != 1 || got[0].TMDBID != 11 {
		t.Errorf("got %+v, want Breaking Bad alone", got)
	}
	if !strings.HasPrefix(tmdb.endpoints[0], "/discover/tv?") {
		t.Errorf("first endpoint = %q, want TMDB's discover list", tmdb.endpoints[0])
	}
}

// deepTMDB has `pages` pages of 20 films each, in falling score, every one
// with enough votes. It records which pages were asked for.
type deepTMDB struct {
	pages int
	mu    sync.Mutex
	asked []string
}

func (d *deepTMDB) TMDBRequest(_ context.Context, _, endpoint string, _ any) (map[string]any, error) {
	d.mu.Lock()
	d.asked = append(d.asked, endpoint)
	d.mu.Unlock()
	var page int
	for p := 1; p <= d.pages; p++ {
		if strings.Contains(endpoint, "page="+strconv.Itoa(p)+"&") {
			page = p
		}
	}
	results := []any{}
	for i := range 20 {
		id := (page-1)*20 + i + 1
		results = append(results, film(id, "Film", 9.0-float64(id)/1000, 50000))
	}
	return map[string]any{"total_pages": float64(d.pages), "results": results}, nil
}

func TestMovies_PagesGoAThousandDeep(t *testing.T) {
	tmdb := &deepTMDB{pages: 500}
	svc := NewService(tmdb, nil)

	first, err := svc.Movies(context.Background(), 1, true)
	if err != nil {
		t.Fatalf("Movies: %v", err)
	}
	if len(tmdb.asked) != poolPages {
		t.Errorf("fetched %d pages, want the pool's %d", len(tmdb.asked), poolPages)
	}
	if len(first) != PageSize || first[0].Rank != 1 || first[PageSize-1].Rank != PageSize {
		t.Fatalf("page 1 = %d titles, ranks %d to %d, want 1 to %d", len(first), first[0].Rank, first[len(first)-1].Rank, PageSize)
	}

	second, _ := svc.Movies(context.Background(), 2, true)
	if len(second) != PageSize || second[0].Rank != PageSize+1 {
		t.Errorf("page 2 starts at rank %d, want %d", second[0].Rank, PageSize+1)
	}
	last, _ := svc.Movies(context.Background(), MaxPage, true)
	if len(last) != PageSize || last[PageSize-1].Rank != maxRankings {
		t.Errorf("last page ends at rank %d, want %d", last[len(last)-1].Rank, maxRankings)
	}
	if past, _ := svc.Movies(context.Background(), MaxPage+1, true); len(past) != 0 {
		t.Errorf("page past the end holds %d, want none", len(past))
	}
	if len(tmdb.asked) != poolPages {
		t.Errorf("later pages fetched again: %d calls, want %d", len(tmdb.asked), poolPages)
	}
}

func TestMovies_ShortListEndsEarly(t *testing.T) {
	tmdb := &deepTMDB{pages: 7} // 140 titles
	svc := NewService(tmdb, nil)

	second, err := svc.Movies(context.Background(), 2, true)
	if err != nil {
		t.Fatalf("Movies: %v", err)
	}
	if len(tmdb.asked) != 7 {
		t.Errorf("fetched %d pages, want TMDB's 7", len(tmdb.asked))
	}
	if len(second) != 40 {
		t.Errorf("page 2 holds %d, want the last 40", len(second))
	}
}

func TestTop_ServesADayOldListWhileItRefreshes(t *testing.T) {
	tmdb := &gatedTMDB{release: make(chan struct{})}
	svc := NewService(tmdb, nil)
	old := []Ranking{{Rank: 1, TMDBID: 1, Title: "Yesterday's first"}}
	svc.cache[mediaMovie] = cacheEntry{data: lists{all: old}, computed: time.Now().Add(-cacheTTL - time.Hour)}

	got, err := svc.Movies(context.Background(), 1, true)
	if err != nil {
		t.Fatalf("Movies: %v", err)
	}
	if len(got) != 1 || got[0].TMDBID != 1 {
		t.Fatalf("got %+v, want the day-old list at once", got)
	}

	close(tmdb.release)
	deadline := time.Now().Add(2 * time.Second)
	for {
		if data, _, _ := svc.cached(mediaMovie); len(data.all) == 1 && data.all[0].TMDBID == 238 {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("the list was not refreshed behind the request")
		}
		time.Sleep(5 * time.Millisecond)
	}
}

func TestTV_WithoutAnimeRanksTheRestUp(t *testing.T) {
	tmdb := &poolTMDB{pool: []any{
		film(11, "Breaking Bad", 8.9, 15000, 18),
		withLanguage(film(12, "Frieren", 8.9, 9000, 16, 10765), "ja"),
		film(13, "Arcane", 8.7, 5000, 16, 10765),
		withLanguage(film(14, "Shogun", 8.6, 4000, 18), "ja"),
	}}
	svc := NewService(tmdb, nil)

	all, err := svc.TV(context.Background(), 1, true)
	if err != nil {
		t.Fatalf("TV: %v", err)
	}
	if len(all) != 4 {
		t.Fatalf("with anime = %d titles, want 4", len(all))
	}
	without, _ := svc.TV(context.Background(), 1, false)
	var ids []int
	for _, r := range without {
		ids = append(ids, r.TMDBID)
	}
	if !slices.Equal(ids, []int{11, 13, 14}) {
		t.Errorf("without anime = %v, want Breaking Bad, Arcane and Shogun", ids)
	}
	if len(without) > 1 && without[1].Rank != 2 {
		t.Errorf("Arcane is #%d, want #2 once Frieren is left out", without[1].Rank)
	}
}

func withLanguage(r map[string]any, lang string) map[string]any {
	r["original_language"] = lang
	return r
}

func TestWarm_FillsBothListsBeforeAnyRequest(t *testing.T) {
	tmdb := &gatedTMDB{release: make(chan struct{})}
	close(tmdb.release)
	svc := NewService(tmdb, nil)

	svc.Warm(context.Background())

	for _, kind := range []mediaKind{mediaMovie, mediaTV} {
		if _, at, ok := svc.cached(kind); !ok || time.Since(at) > time.Minute {
			t.Errorf("list %d not cached after Warm", kind)
		}
	}
	before := tmdb.calls.Load()
	if _, err := svc.Movies(context.Background(), 1, true); err != nil {
		t.Fatalf("Movies: %v", err)
	}
	if n := tmdb.calls.Load(); n != before {
		t.Errorf("a request after Warm fetched %d pages, want none", n-before)
	}
}
