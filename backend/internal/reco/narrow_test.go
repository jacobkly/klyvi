package reco

import (
	"context"
	"net/http"
	"slices"
	"testing"

	"github.com/google/uuid"
)

func TestParseNarrow(t *testing.T) {
	cases := []struct {
		name                   string
		genres, subs, from, to string
		wantGenres             []int
		wantSubs               []string
		wantFrom, wantTo       int
		wantErr                bool
	}{
		{name: "nothing narrows nothing"},
		{name: "genres", genres: "80,53", wantGenres: []int{80, 53}},
		{name: "a repeated genre counts once", genres: "80,80", wantGenres: []int{80}},
		{name: "empty pieces are skipped", genres: "80,,53,", wantGenres: []int{80, 53}},
		{name: "a genre name", genres: "crime", wantErr: true},
		{name: "a series genre", genres: "10759", wantErr: true},
		{name: "four genres", genres: "28,12,16,35", wantErr: true},
		{name: "subgenres", subs: "heist,slasher", wantSubs: []string{"heist", "slasher"}},
		{name: "a repeated subgenre counts once", subs: "heist,heist", wantSubs: []string{"heist"}},
		{name: "an unknown subgenre", subs: "heist,nope", wantErr: true},
		{name: "a decade", from: "1990", to: "1999", wantFrom: 1990, wantTo: 1999},
		{name: "an open start", to: "1969", wantTo: 1969},
		{name: "an open end", from: "2020", wantFrom: 2020},
		{name: "one year", from: "1994", to: "1994", wantFrom: 1994, wantTo: 1994},
		{name: "from after to", from: "2000", to: "1990", wantErr: true},
		{name: "not a year", from: "19x0", wantErr: true},
		{name: "too early", from: "1500", wantErr: true},
		{name: "too late", to: "3000", wantErr: true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := ParseNarrow(tc.genres, tc.subs, tc.from, tc.to)
			if tc.wantErr {
				if err == nil {
					t.Fatalf("ParseNarrow = %+v, want an error", got)
				}
				return
			}
			if err != nil {
				t.Fatalf("ParseNarrow: %v", err)
			}
			if !slices.Equal(got.Genres, tc.wantGenres) || !slices.Equal(got.Subgenres, tc.wantSubs) ||
				got.From != tc.wantFrom || got.To != tc.wantTo {
				t.Errorf("ParseNarrow = %+v, want genres %v, subgenres %v, from %d, to %d",
					got, tc.wantGenres, tc.wantSubs, tc.wantFrom, tc.wantTo)
			}
			if got.IsZero() != (tc.name == "nothing narrows nothing") {
				t.Errorf("IsZero = %v", got.IsZero())
			}
		})
	}
}

// Every subgenre the API names reads at least one keyword, so none of them
// is a filter that can never match.
func TestSubgenres_EachReadsAKeyword(t *testing.T) {
	for slug, ids := range subgenreKeywords {
		if len(ids) == 0 {
			t.Errorf("subgenre %q reads no keywords", slug)
		}
	}
}

// A keyword with the features a narrow reads.
func narrowTitle(id int, mediaType string, genres, keywords []int, year int) Candidate {
	c := pick(id, mediaType, genres, keywords)
	c.Features.Year = year
	return c
}

const (
	kwHeist   = 10051
	kwRobbery = 15363
	kwSlasher = 12339
)

func TestNarrowFits(t *testing.T) {
	cases := []struct {
		name   string
		mood   Mood
		narrow Narrow
		c      Candidate
		want   bool
	}{
		{"crime thriller has both", MoodAny, Narrow{Genres: []int{80, 53}},
			narrowTitle(1, "movie", []int{80, 53, 18}, nil, 2010), true},
		{"crime alone lacks thriller", MoodAny, Narrow{Genres: []int{80, 53}},
			narrowTitle(1, "movie", []int{80}, nil, 2010), false},
		{"a heist", MoodAny, Narrow{Subgenres: []string{"heist"}},
			narrowTitle(1, "movie", []int{80}, []int{kwHeist}, 2010), true},
		{"a bank robbery is a heist", MoodAny, Narrow{Subgenres: []string{"heist"}},
			narrowTitle(1, "movie", []int{80}, []int{kwRobbery}, 2010), true},
		{"either subgenre will do", MoodAny, Narrow{Subgenres: []string{"heist", "slasher"}},
			narrowTitle(1, "movie", []int{27}, []int{kwSlasher}, 1980), true},
		{"no subgenre keyword", MoodAny, Narrow{Subgenres: []string{"heist"}},
			narrowTitle(1, "movie", []int{80}, []int{500}, 2010), false},
		{"the first year of a span", MoodAny, Narrow{From: 1990, To: 1999},
			narrowTitle(1, "movie", []int{18}, nil, 1990), true},
		{"the last year of a span", MoodAny, Narrow{From: 1990, To: 1999},
			narrowTitle(1, "movie", []int{18}, nil, 1999), true},
		{"past the span", MoodAny, Narrow{From: 1990, To: 1999},
			narrowTitle(1, "movie", []int{18}, nil, 2000), false},
		{"before the span", MoodAny, Narrow{From: 1990},
			narrowTitle(1, "movie", []int{18}, nil, 1989), false},
		{"an unknown year", MoodAny, Narrow{From: 1990},
			narrowTitle(1, "movie", []int{18}, nil, 0), false},
		{"a series in the genres", MoodAny, Narrow{Genres: []int{80}},
			narrowTitle(1, "tv", []int{80, 18}, nil, 2016), true},
		{"old stays before 2000 with a later end", MoodOld, Narrow{To: 2010},
			narrowTitle(1, "movie", []int{18}, nil, 2005), false},
		{"old and a start", MoodOld, Narrow{From: 1990},
			narrowTitle(1, "movie", []int{18}, nil, 1995), true},
		{"light and a genre", MoodLight, Narrow{Genres: []int{16}},
			narrowTitle(1, "movie", []int{16, 10751}, nil, 2010), true},
		{"light still keeps horror out", MoodLight, Narrow{Genres: []int{35}},
			narrowTitle(1, "movie", []int{35, 27}, nil, 2010), false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			r, _ := ruleFor(tc.mood, tc.narrow)
			if got := r.fits(tc.c); got != tc.want {
				t.Errorf("fits = %v, want %v", got, tc.want)
			}
		})
	}
}

// noPopularCatalog has no most voted draw, so a narrowed feed can fill only
// from the draw that reads its genres and subgenres.
type noPopularCatalog struct{ moodCatalog }

func (noPopularCatalog) SampleMovieCandidates(context.Context, int) ([]Candidate, error) {
	return nil, nil
}

func (noPopularCatalog) SampleSeriesCandidates(context.Context, int) ([]Candidate, error) {
	return nil, nil
}

// A user whose taste holds no heist still gets a feed of heists, found by
// the subgenre's keywords, and a crime thriller narrow is found by its
// genres, both without the most voted draw.
func TestNarrowFeed_FillsFromTheNarrowsOwnDraw(t *testing.T) {
	var films []Candidate
	for i := range 20 {
		films = append(films, pick(100+i, "movie", []int{18}, []int{500})) // their taste
	}
	for i := range 6 {
		films = append(films, pick(200+i, "movie", []int{80}, []int{kwHeist})) // heists
	}
	for i := range 4 {
		films = append(films, pick(300+i, "movie", []int{80, 53}, nil)) // crime thrillers
	}
	films = append(films, pick(400, "movie", []int{53}, nil)) // a thriller, not crime

	cat := noPopularCatalog{moodCatalog{
		films:   films,
		history: map[int]*MediaFeatures{1: pick(1, "movie", []int{18}, []int{500}).Features},
	}}
	rated := rowsSignal{{MediaID: 1, MediaType: "movie", Kind: "rated", Rating: ptrInt(95)}}
	orch := NewOrchestrator(cat, rated, stubSeen{}, DefaultConfig()).WithTier1(NewTier1(DefaultConfig()))

	cases := []struct {
		name   string
		narrow Narrow
		want   []int
	}{
		{"heist", Narrow{Subgenres: []string{"heist"}}, []int{200, 201, 202, 203, 204, 205}},
		{"crime thriller", Narrow{Genres: []int{80, 53}}, []int{300, 301, 302, 303}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			out, err := orch.NarrowFeed(context.Background(), uuid.New(), FeedMovies, MoodAny, tc.narrow, 10, 0)
			if err != nil {
				t.Fatalf("NarrowFeed: %v", err)
			}
			got := idsOf(out)
			slices.Sort(got)
			if !slices.Equal(got, tc.want) {
				t.Errorf("%s feed = %v, want %v", tc.name, got, tc.want)
			}
		})
	}
}

// A narrowed feed is ranked for the request, never served from or put in
// the cache: asked for after the plain feed was cached, it holds only the
// titles that fit, and the plain feed after it still holds them all.
func TestNarrowFeed_SkipsTheCache(t *testing.T) {
	repos := newCountedRepos(0)
	for i := 1; i <= 10; i++ {
		c := pick(i, "movie", []int{18}, nil)
		c.Features.Year = 1980 + i // 1981 to 1990
		c.VoteAverage = float64(1000 - i)
		repos.cands = append(repos.cands, c)
	}
	orch, _ := newCachedOrchestrator(repos)
	ctx, user := context.Background(), uuid.New()

	if _, err := orch.Feed(ctx, user, FeedAll, 10, 0); err != nil {
		t.Fatalf("plain feed: %v", err)
	}
	narrowed, err := orch.NarrowFeed(ctx, user, FeedAll, MoodAny, Narrow{From: 1981, To: 1983}, 10, 0)
	if err != nil {
		t.Fatalf("narrowed feed: %v", err)
	}
	if got := idsOf(narrowed); !slices.Equal(got, []int{1, 2, 3}) {
		t.Errorf("narrowed feed = %v, want the three titles from 1981 to 1983", got)
	}
	plain, err := orch.Feed(ctx, user, FeedAll, 10, 0)
	if err != nil {
		t.Fatalf("plain feed again: %v", err)
	}
	if len(plain) != 10 {
		t.Errorf("plain feed after a narrowed one holds %d titles, want 10", len(plain))
	}
}

// ?genres=, ?subgenres=, ?from= and ?to= narrow the feed. A value the feed
// cannot read is the caller's mistake, not an empty feed.
func TestFeedHandler_ReadsTheNarrow(t *testing.T) {
	cases := []struct {
		query string
		want  int
	}{
		{"?genres=80,53", http.StatusOK},
		{"?genres=80&subgenres=heist,neo-noir&mood=heavy", http.StatusOK},
		{"?from=1990&to=1999&media=tv", http.StatusOK},
		{"?to=1969", http.StatusOK},
		{"?genres=crime", http.StatusBadRequest},
		{"?genres=28,12,16,35", http.StatusBadRequest},
		{"?subgenres=nope", http.StatusBadRequest},
		{"?from=2000&to=1990", http.StatusBadRequest},
		{"?from=abc", http.StatusBadRequest},
	}
	for _, tc := range cases {
		t.Run(tc.query, func(t *testing.T) {
			if rec := getFeed(t, tc.query); rec.Code != tc.want {
				t.Errorf("status = %d, want %d: %s", rec.Code, tc.want, rec.Body)
			}
		})
	}
}
