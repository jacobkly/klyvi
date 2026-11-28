package reco

import (
	"context"
	"slices"
	"testing"

	"github.com/google/uuid"
)

// moodCatalog retrieves the way the real catalog does: a taste or mood draw
// returns only the titles that share a genre or keyword with it, most voted
// first, and the popular draw returns everything.
type moodCatalog struct {
	films, series []Candidate
	history       map[int]*MediaFeatures
}

func sharingAny(cs []Candidate, genreIDs, keywordIDs []int, limit int) []Candidate {
	var out []Candidate
	for _, c := range cs {
		f := c.Features
		if slices.ContainsFunc(f.GenreIDs, func(g int) bool { return slices.Contains(genreIDs, g) }) ||
			slices.ContainsFunc(f.KeywordIDs, func(k int) bool { return slices.Contains(keywordIDs, k) }) {
			out = append(out, c)
		}
	}
	return firstN(out, limit)
}

func (m moodCatalog) SampleMovieCandidates(_ context.Context, limit int) ([]Candidate, error) {
	return firstN(m.films, limit), nil
}

func (m moodCatalog) CandidatesByTaste(_ context.Context, genreIDs, keywordIDs []int, _, limit int) ([]Candidate, error) {
	return sharingAny(m.films, genreIDs, keywordIDs, limit), nil
}

func (m moodCatalog) SampleSeriesCandidates(_ context.Context, limit int) ([]Candidate, error) {
	return firstN(m.series, limit), nil
}

func (m moodCatalog) SeriesCandidatesByTaste(_ context.Context, genreIDs, keywordIDs []int, _, limit int) ([]Candidate, error) {
	return sharingAny(m.series, CanonicalTVGenres(genreIDs), keywordIDs, limit), nil
}

func (m moodCatalog) CandidatesByMediaIDs(_ context.Context, ids []int) ([]Candidate, error) {
	var out []Candidate
	for _, id := range ids {
		if f, ok := m.history[id]; ok {
			out = append(out, Candidate{MediaID: id, MediaType: f.MediaType, Features: f})
		}
	}
	return out, nil
}

func (moodCatalog) LookupReasonNames(context.Context, []int, []int) (map[int]string, map[int]string, error) {
	return nil, nil, nil
}

func (moodCatalog) CardDetails(context.Context, []int, []int) (map[int]CardDetails, error) {
	return map[int]CardDetails{}, nil
}

// moodTitle is a well voted title with the features a mood reads.
func moodTitle(id int, mediaType string, genres []int, year, runtime int) Candidate {
	c := pick(id, mediaType, genres, nil)
	c.Features.Year, c.Features.Runtime = year, runtime
	return c
}

// Find next asks for 3, 5 or 7 picks in a mood. A user whose taste holds one
// light title still gets a full light feed: that title first, then the most
// voted light titles, which share nothing with their taste.
func TestMoodFeed_FillsFromPopularTitlesWhenTasteHasFew(t *testing.T) {
	var films []Candidate
	for i := range 30 {
		films = append(films, pick(100+i, "movie", []int{18}, []int{500})) // their taste, not light
	}
	films = append(films, pick(200, "movie", []int{18, 35}, []int{500})) // their taste, and light
	for i := range 10 {
		films = append(films, pick(300+i, "movie", []int{35}, []int{900})) // light, not their taste
	}
	films = append(films, pick(400, "movie", []int{35, 27}, nil)) // a horror comedy is not light

	cat := moodCatalog{
		films:   films,
		history: map[int]*MediaFeatures{1: pick(1, "movie", []int{18}, []int{500}).Features},
	}
	rated := rowsSignal{{MediaID: 1, MediaType: "movie", Kind: "rated", Rating: ptrInt(95)}}
	orch := NewOrchestrator(cat, rated, stubSeen{}, DefaultConfig()).WithTier1(NewTier1(DefaultConfig()))

	out, err := orch.MoodFeed(context.Background(), uuid.New(), FeedMovies, MoodLight, 10, 0)
	if err != nil {
		t.Fatalf("MoodFeed: %v", err)
	}
	ids := idsOf(out)
	if len(out) != 10 {
		t.Fatalf("light feed holds %d titles, want 10: %v", len(out), ids)
	}
	if ids[0] != 200 {
		t.Errorf("light feed opens on %d, want 200, the light title in their taste: %v", ids[0], ids)
	}
	for _, id := range ids[1:] {
		if id < 300 || id > 309 {
			t.Errorf("light feed holds %d, which is not a light title: %v", id, ids)
		}
	}
	for _, s := range out {
		if s.Reasons == nil {
			t.Errorf("title %d has nil reasons, which encodes as null", s.MediaID)
		}
	}
}

// A cold user's mood feed holds only titles that fit, and a short mood has
// no series, whose runtime it cannot read.
func TestMoodFeed_HoldsOnlyTitlesThatFit(t *testing.T) {
	cat := moodCatalog{
		films: []Candidate{
			moodTitle(1, "movie", []int{35}, 2015, 95),
			moodTitle(2, "movie", []int{18}, 1994, 142),
			moodTitle(3, "movie", []int{28}, 2019, 0),
			moodTitle(4, "movie", []int{27}, 1980, 101),
		},
		series: []Candidate{
			moodTitle(1001, "tv", []int{35}, 1998, 0),
			moodTitle(1002, "tv", []int{18}, 2016, 0),
		},
	}
	orch := NewOrchestrator(cat, stubSignal{}, stubSeen{}, DefaultConfig()).WithTier0(NewTier0())

	cases := []struct {
		mood Mood
		want []int
	}{
		{MoodShort, []int{1, 4}},
		{MoodOld, []int{2, 4, 1001}},
		{MoodLight, []int{1, 1001}},
		{MoodHeavy, []int{2, 1002}},
		{MoodSlow, []int{2, 1002}},
	}
	for _, tc := range cases {
		t.Run(string(tc.mood), func(t *testing.T) {
			out, err := orch.MoodFeed(context.Background(), uuid.New(), FeedAll, tc.mood, 30, 0)
			if err != nil {
				t.Fatalf("MoodFeed: %v", err)
			}
			got := idsOf(out)
			slices.Sort(got)
			if !slices.Equal(got, tc.want) {
				t.Errorf("%s feed = %v, want %v", tc.mood, got, tc.want)
			}
		})
	}
}

func TestMoodFits(t *testing.T) {
	cases := []struct {
		name string
		mood Mood
		c    Candidate
		want bool
	}{
		{"short film", MoodShort, moodTitle(1, "movie", []int{18}, 2010, 95), true},
		{"two hours is short", MoodShort, moodTitle(1, "movie", []int{18}, 2010, 120), true},
		{"long film", MoodShort, moodTitle(1, "movie", []int{18}, 2010, 150), false},
		{"unknown runtime", MoodShort, moodTitle(1, "movie", []int{18}, 2010, 0), false},
		{"series is never short", MoodShort, moodTitle(1, "tv", []int{35}, 2010, 25), false},
		{"drama is slow", MoodSlow, moodTitle(1, "movie", []int{18, 9648}, 2010, 0), true},
		{"action drama is not slow", MoodSlow, moodTitle(1, "movie", []int{18, 28}, 2010, 0), false},
		{"comedy is not slow", MoodSlow, moodTitle(1, "movie", []int{35}, 2010, 0), false},
		{"romance is light", MoodLight, moodTitle(1, "movie", []int{10749, 18}, 2010, 0), true},
		{"animated series is light", MoodLight, moodTitle(1, "tv", []int{16}, 2010, 0), true},
		{"horror comedy is not light", MoodLight, moodTitle(1, "movie", []int{35, 27}, 2010, 0), false},
		{"drama is not light", MoodLight, moodTitle(1, "movie", []int{18}, 2010, 0), false},
		{"war is heavy", MoodHeavy, moodTitle(1, "movie", []int{10752}, 2010, 0), true},
		{"crime is heavy", MoodHeavy, moodTitle(1, "tv", []int{80}, 2010, 0), true},
		{"crime comedy is not heavy", MoodHeavy, moodTitle(1, "movie", []int{80, 35}, 2010, 0), false},
		{"1999 is old", MoodOld, moodTitle(1, "movie", []int{18}, 1999, 0), true},
		{"2000 is not old", MoodOld, moodTitle(1, "movie", []int{18}, 2000, 0), false},
		{"unknown year", MoodOld, moodTitle(1, "movie", []int{18}, 0, 0), false},
		{"no features", MoodLight, Candidate{MediaID: 1, MediaType: "movie"}, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := moodRules[tc.mood].fits(tc.c); got != tc.want {
				t.Errorf("fits = %v, want %v", got, tc.want)
			}
		})
	}
}

func TestParseMood(t *testing.T) {
	cases := []struct {
		in     string
		want   Mood
		wantOK bool
	}{
		{"", MoodAny, true},
		{"any", MoodAny, true},
		{"short", MoodShort, true},
		{"slow", MoodSlow, true},
		{"light", MoodLight, true},
		{"heavy", MoodHeavy, true},
		{"old", MoodOld, true},
		{"Light", "", false},
		{"funny", "", false},
	}
	for _, tc := range cases {
		got, ok := ParseMood(tc.in)
		if got != tc.want || ok != tc.wantOK {
			t.Errorf("ParseMood(%q) = %q, %v, want %q, %v", tc.in, got, ok, tc.want, tc.wantOK)
		}
	}
}

// Each mood is its own cache entry: a light feed asked for after the plain
// feed was cached holds only light titles, and a write drops the mood feeds
// with the rest.
func TestMoodFeed_CachesEachMoodApart(t *testing.T) {
	repos := newCountedRepos(0)
	for i := 1; i <= 10; i++ {
		genres := []int{18}
		if i%2 == 0 {
			genres = []int{35}
		}
		c := pick(i, "movie", genres, nil)
		c.VoteAverage = float64(1000 - i)
		repos.cands = append(repos.cands, c)
	}
	orch, fc := newCachedOrchestrator(repos)
	ctx, user := context.Background(), uuid.New()

	if _, err := orch.Feed(ctx, user, FeedAll, 10, 0); err != nil {
		t.Fatalf("plain feed: %v", err)
	}
	light, err := orch.MoodFeed(ctx, user, FeedAll, MoodLight, 10, 0)
	if err != nil {
		t.Fatalf("light feed: %v", err)
	}
	if got := idsOf(light); !slices.Equal(got, []int{2, 4, 6, 8, 10}) {
		t.Fatalf("light feed = %v, want the five comedies", got)
	}

	fc.Invalidate(user)
	before := repos.loads.Load()
	if _, err := orch.MoodFeed(ctx, user, FeedAll, MoodLight, 10, 0); err != nil {
		t.Fatalf("light feed after invalidate: %v", err)
	}
	if repos.loads.Load() == before {
		t.Error("the light feed was served from the cache after Invalidate")
	}
}
