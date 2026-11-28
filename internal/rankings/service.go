package rankings

import (
	"context"
	"fmt"
	"log"
	"slices"
	"strconv"
	"sync"
	"time"

	"golang.org/x/sync/errgroup"
	"golang.org/x/sync/singleflight"

	"klyvi-api/internal/anime"
	"klyvi-api/internal/toprated"
)

// TMDBClient is the external boundary: fetch a list page. Mirrors the small
// behaviour contract the movies/tv services use.
type TMDBClient interface {
	TMDBRequest(ctx context.Context, method, endpoint string, body interface{}) (map[string]interface{}, error)
}

// MediaIDResolver maps TMDB ids to internal media_index ids for items already
// in the local catalog, so a ranking can carry a media_id the client can act
// on. Unknown ids are simply absent from the returned map.
type MediaIDResolver interface {
	ResolveMovieMediaIDs(ctx context.Context, tmdbIDs []int) (map[int]int, error)
}

// poolPages is how deep the pool goes into TMDB's discover list, best score
// first: up to 100 pages of 20, so 2,000 titles, re-ranked and cut to
// maxRankings. Twice as deep as the cut, so a title with many votes and a
// slightly lower score still finds its place.
const poolPages = 100

// fetchWorkers is how many pool pages are fetched at once. The TMDB client
// shares one rate limit with page requests, so the pool takes part of it.
const fetchWorkers = 4

// PageSize is how many ranked titles one page of a top list holds.
const PageSize = 100

// MaxPage is the last page a top list has.
const MaxPage = maxRankings / PageSize

// cacheTTL keeps a computed top list for a day. Rankings move slowly and the
// pool is public, so a per-request TMDB fan-out would be wasteful. An older
// list is still served while a new one is computed behind it.
const cacheTTL = 24 * time.Hour

// lists is one computed top list, ranked twice: with anime, and without it,
// where the titles below an anime title move up into its place.
type lists struct {
	all          []Ranking
	withoutAnime []Ranking
}

type cacheEntry struct {
	data     lists
	computed time.Time
}

type Service struct {
	client   TMDBClient
	resolver MediaIDResolver

	mu    sync.Mutex
	cache map[mediaKind]cacheEntry

	// misses collapses concurrent fetches of one list into one.
	misses singleflight.Group
}

func NewService(client TMDBClient, resolver MediaIDResolver) *Service {
	return &Service{client: client, resolver: resolver, cache: map[mediaKind]cacheEntry{}}
}

// Movies returns one page of the top movies, PageSize to a page, 1-based,
// ranked with or without anime. A page past the end is empty.
func (s *Service) Movies(ctx context.Context, page int, withAnime bool) ([]Ranking, error) {
	return s.page(ctx, mediaMovie, page, withAnime)
}

// TV returns one page of the top TV series, as Movies does.
func (s *Service) TV(ctx context.Context, page int, withAnime bool) ([]Ranking, error) {
	return s.page(ctx, mediaTV, page, withAnime)
}

// Warm computes both lists, so the first visitor after a start does not
// wait for TMDB. An error is logged, and the first request tries again.
func (s *Service) Warm(ctx context.Context) {
	for _, kind := range []mediaKind{mediaMovie, mediaTV} {
		if _, err := s.load(ctx, kind); err != nil {
			log.Printf("rankings: warm %d: %v", kind, err)
		}
	}
}

func (s *Service) page(ctx context.Context, kind mediaKind, page int, withAnime bool) ([]Ranking, error) {
	l, err := s.top(ctx, kind)
	if err != nil {
		return nil, err
	}
	if withAnime {
		return pageOf(l.all, page), nil
	}
	return pageOf(l.withoutAnime, page), nil
}

// pageOf cuts one page out of a ranked list.
func pageOf(all []Ranking, page int) []Ranking {
	start := (page - 1) * PageSize
	if page < 1 || start >= len(all) {
		return []Ranking{}
	}
	return all[start:min(start+PageSize, len(all))]
}

func (s *Service) top(ctx context.Context, kind mediaKind) (lists, error) {
	cached, at, ok := s.cached(kind)
	if ok && time.Since(at) <= cacheTTL {
		return cached, nil
	}
	if ok {
		// A day old: serve it, and compute the new list behind this request.
		go func() {
			if _, err := s.load(ctx, kind); err != nil {
				log.Printf("rankings: refresh %d: %v", kind, err)
			}
		}()
		return cached, nil
	}
	return s.load(ctx, kind)
}

// load computes a list, once however many callers ask at the same time. The
// list is cached for every visitor, so the fetch runs to the end even if the
// request that started it goes away.
func (s *Service) load(ctx context.Context, kind mediaKind) (lists, error) {
	v, err, _ := s.misses.Do(strconv.Itoa(int(kind)), func() (any, error) {
		// A caller that missed just as a fetch finished finds it here.
		if cached, at, ok := s.cached(kind); ok && time.Since(at) <= cacheTTL {
			return cached, nil
		}
		return s.compute(context.WithoutCancel(ctx), kind)
	})
	if err != nil {
		return lists{}, err
	}
	return v.(lists), nil
}

// compute fetches the list from TMDB, resolves media ids and caches it.
func (s *Service) compute(ctx context.Context, kind mediaKind) (lists, error) {
	results, err := s.fetchPages(ctx, kind)
	if err != nil {
		return lists{}, err
	}

	// media_id resolution is best-effort and movies-only: TV series-level
	// index rows do not exist yet, so TV rankings carry null media_ids.
	var resolved map[int]int
	if kind == mediaMovie && s.resolver != nil {
		ids := make([]int, 0, len(results))
		for _, r := range results {
			if id := intField(r, "id"); id != 0 {
				ids = append(ids, id)
			}
		}
		if m, err := s.resolver.ResolveMovieMediaIDs(ctx, ids); err == nil {
			resolved = m
		}
	}

	ranked := weigh(results, kind)
	l := lists{
		all:          normalizeRankings(ranked, kind, resolved),
		withoutAnime: normalizeRankings(slices.DeleteFunc(slices.Clone(ranked), anime.Result), kind, resolved),
	}
	s.store(kind, l)
	return l, nil
}

// fetchPages reads page 1 to learn how many pages TMDB has, then the rest of
// the pool a few at a time. Results keep TMDB's page order.
func (s *Service) fetchPages(ctx context.Context, kind mediaKind) ([]map[string]any, error) {
	path := toprated.MoviePath
	if kind == mediaTV {
		path = toprated.TVPath
	}
	fetch := func(ctx context.Context, page int) (map[string]any, error) {
		resp, err := s.client.TMDBRequest(ctx, "GET", path(page), nil)
		if err != nil {
			return nil, fmt.Errorf("fetch %s: %w", path(page), err)
		}
		return resp, nil
	}

	first, err := fetch(ctx, 1)
	if err != nil {
		return nil, err
	}
	last := min(intField(first, "total_pages"), poolPages)
	pages := make([][]map[string]any, max(last, 1))
	pages[0] = results(first)

	g, gctx := errgroup.WithContext(ctx)
	g.SetLimit(fetchWorkers)
	for page := 2; page <= last; page++ {
		g.Go(func() error {
			resp, err := fetch(gctx, page)
			if err != nil {
				return err
			}
			pages[page-1] = results(resp)
			return nil
		})
	}
	if err := g.Wait(); err != nil {
		return nil, err
	}

	var all []map[string]any
	for _, p := range pages {
		all = append(all, p...)
	}
	return all, nil
}

func results(resp map[string]any) []map[string]any {
	raw, _ := resp["results"].([]any)
	out := make([]map[string]any, 0, len(raw))
	for _, r := range raw {
		if m, ok := r.(map[string]any); ok {
			out = append(out, m)
		}
	}
	return out
}

func (s *Service) cached(kind mediaKind) (lists, time.Time, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	e, ok := s.cache[kind]
	return e.data, e.computed, ok
}

func (s *Service) store(kind mediaKind, data lists) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.cache[kind] = cacheEntry{data: data, computed: time.Now()}
}
