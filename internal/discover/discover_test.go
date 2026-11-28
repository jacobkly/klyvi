package discover

import (
	"context"
	"errors"
	"net/url"
	"slices"
	"strings"
	"testing"
	"time"
)

// today is the clock every endpoint test reads.
var today = time.Date(2026, 11, 28, 15, 0, 0, 0, time.UTC)

// params decodes an endpoint's query so a test can read one value at a time.
func params(t *testing.T, endpoint string) (string, url.Values) {
	t.Helper()
	path, raw, ok := strings.Cut(endpoint, "?")
	if !ok {
		t.Fatalf("endpoint %q has no query", endpoint)
	}
	v, err := url.ParseQuery(raw)
	if err != nil {
		t.Fatalf("parse %q: %v", raw, err)
	}
	return path, v
}

func TestEndpoint(t *testing.T) {
	cases := []struct {
		name string
		kind Kind
		q    Query
		want map[string]string // "" means the parameter is absent
	}{
		{
			name: "popular films by default, with no floor or date cap",
			kind: Movie,
			q:    Query{},
			want: map[string]string{
				"sort_by": "popularity.desc", "vote_count.gte": "", "page": "1",
				"include_adult": "false", "language": "en-US",
				"primary_release_date.lte": "", "without_genres": "",
			},
		},
		{
			name: "every genre must match",
			kind: Movie,
			q:    Query{Genres: []int{10749, 35}},
			want: map[string]string{"with_genres": "10749,35"},
		},
		{
			name: "a year range covers whole years",
			kind: Movie,
			q:    Query{YearFrom: 1970, YearTo: 1979, Sort: SortPopular},
			want: map[string]string{
				"primary_release_date.gte": "1970-01-01",
				"primary_release_date.lte": "1979-12-31",
			},
		},
		{
			name: "popular may reach past today",
			kind: Movie,
			q:    Query{YearTo: 2027},
			want: map[string]string{"primary_release_date.lte": "2027-12-31"},
		},
		{
			name: "rating holds well rated films only, up to today",
			kind: Movie,
			q:    Query{Sort: SortRating},
			want: map[string]string{
				"sort_by": "vote_average.desc", "vote_count.gte": "1000",
				"primary_release_date.lte": "2026-11-28",
			},
		},
		{
			name: "newest stops at today, even when the range runs on",
			kind: Movie,
			q:    Query{Sort: SortNewest, YearFrom: 2020, YearTo: 2029},
			want: map[string]string{
				"sort_by": "primary_release_date.desc", "vote_count.gte": "20",
				"primary_release_date.gte": "2020-01-01", "primary_release_date.lte": "2026-11-28",
			},
		},
		{
			name: "an earlier end than today stays",
			kind: Movie,
			q:    Query{Sort: SortOldest, YearTo: 1969},
			want: map[string]string{
				"sort_by": "primary_release_date.asc", "primary_release_date.lte": "1969-12-31",
			},
		},
		{
			name: "most rated",
			kind: Movie,
			q:    Query{Sort: SortVotes},
			want: map[string]string{"sort_by": "vote_count.desc", "vote_count.gte": "20"},
		},
		{
			name: "films A to Z",
			kind: Movie,
			q:    Query{Sort: SortTitle},
			want: map[string]string{"sort_by": "title.asc"},
		},
		{
			name: "series leave out talk, news, reality and soap",
			kind: TV,
			q:    Query{},
			want: map[string]string{"without_genres": "10767,10763,10764,10766", "sort_by": "popularity.desc"},
		},
		{
			name: "series read first air dates and lower floors",
			kind: TV,
			q:    Query{Sort: SortRating, YearFrom: 1990, YearTo: 1999},
			want: map[string]string{
				"sort_by": "vote_average.desc", "vote_count.gte": "300",
				"first_air_date.gte": "1990-01-01", "first_air_date.lte": "1999-12-31",
				"primary_release_date.gte": "",
			},
		},
		{
			name: "series A to Z",
			kind: TV,
			q:    Query{Sort: SortTitle},
			want: map[string]string{"sort_by": "name.asc", "vote_count.gte": "10"},
		},
		{
			name: "pages clamp to what TMDB serves",
			kind: Movie,
			q:    Query{Page: 900},
			want: map[string]string{"page": "500"},
		},
		{
			name: "a page below 1 is page 1",
			kind: TV,
			q:    Query{Page: -3},
			want: map[string]string{"page": "1"},
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			path, v := params(t, tc.kind.endpoint(tc.q, today, false))
			if path != tc.kind.path {
				t.Errorf("path = %q, want %q", path, tc.kind.path)
			}
			for key, want := range tc.want {
				if got := v.Get(key); got != want {
					t.Errorf("%s = %q, want %q", key, got, want)
				}
			}
		})
	}
}

// One query is one cache key, whatever order its parts were set in.
func TestEndpoint_IsStable(t *testing.T) {
	q := Query{Genres: []int{18, 80}, YearFrom: 2000, Sort: SortRating, Page: 2}
	if a, b := Movie.endpoint(q, today, false), Movie.endpoint(q, today, false); a != b {
		t.Errorf("endpoint differs between calls: %q, %q", a, b)
	}
}

type fakeTMDB struct {
	endpoints []string
	resp      map[string]any
	err       error
	// totals, when set, answers by vote floor: total_results for each
	// vote_count.gte value.
	totals map[string]int
}

func (f *fakeTMDB) TMDBRequest(_ context.Context, _, endpoint string, _ interface{}) (map[string]interface{}, error) {
	f.endpoints = append(f.endpoints, endpoint)
	if f.totals != nil {
		_, raw, _ := strings.Cut(endpoint, "?")
		v, _ := url.ParseQuery(raw)
		return map[string]any{"results": []any{}, "total_results": float64(f.totals[v.Get("vote_count.gte")])}, nil
	}
	return f.resp, f.err
}

func page(results ...map[string]any) map[string]any {
	rs := make([]any, len(results))
	for i, r := range results {
		rs[i] = r
	}
	return map[string]any{"page": float64(1), "results": rs, "total_pages": float64(1), "total_results": float64(len(rs))}
}

func title(id int, lang string, genres ...int) map[string]any {
	gs := make([]any, len(genres))
	for i, g := range genres {
		gs[i] = float64(g)
	}
	return map[string]any{"id": float64(id), "original_language": lang, "genre_ids": gs}
}

func resultIDs(resp map[string]any) []int {
	var ids []int
	for _, r := range resp["results"].([]any) {
		ids = append(ids, int(r.(map[string]any)["id"].(float64)))
	}
	return ids
}

func TestDiscover_DropsAnimeOnRequest(t *testing.T) {
	resp := page(title(1, "ja", 16, 28), title(2, "en", 16), title(3, "ja", 18))
	cases := []struct {
		withAnime bool
		want      []int
	}{
		{true, []int{1, 2, 3}},
		{false, []int{2, 3}},
	}
	for _, tc := range cases {
		svc := NewService(&fakeTMDB{resp: resp})
		got, err := svc.Discover(context.Background(), Movie, Query{WithAnime: tc.withAnime})
		if err != nil {
			t.Fatalf("Discover: %v", err)
		}
		if ids := resultIDs(got); !slices.Equal(ids, tc.want) {
			t.Errorf("anime %v: results = %v, want %v", tc.withAnime, ids, tc.want)
		}
	}
	if n := len(resp["results"].([]any)); n != 3 {
		t.Errorf("the shared response lost results: %d left", n)
	}
}

func TestDiscover_WrapsTheTMDBError(t *testing.T) {
	boom := errors.New("upstream")
	svc := NewService(&fakeTMDB{err: boom})
	if _, err := svc.Discover(context.Background(), TV, Query{}); !errors.Is(err, boom) {
		t.Errorf("err = %v, want it to wrap %v", err, boom)
	}
}

func TestDiscover_AsksForTheQuery(t *testing.T) {
	tmdb := &fakeTMDB{resp: page()}
	svc := NewService(tmdb)
	svc.now = func() time.Time { return today }
	if _, err := svc.Discover(context.Background(), TV, Query{Genres: []int{10765}, Sort: SortNewest}); err != nil {
		t.Fatalf("Discover: %v", err)
	}
	want := TV.endpoint(Query{Genres: []int{10765}, Sort: SortNewest}, today, false)
	if !slices.Equal(tmdb.endpoints, []string{want}) {
		t.Errorf("asked TMDB for %q, want %q", tmdb.endpoints, want)
	}
}

// A rating list keeps the higher vote floor while it fills two pages, and
// widens to the lower floor for a filter too narrow for it.
func TestDiscover_WidensANarrowRatingList(t *testing.T) {
	cases := []struct {
		name   string
		kind   Kind
		totals map[string]int
		floors []string
	}{
		{"films that fill the list", Movie, map[string]int{"1000": 40}, []string{"1000"}},
		{"films too few at 1000", Movie, map[string]int{"1000": 8, "200": 25}, []string{"1000", "200"}},
		{"series too few at 300", TV, map[string]int{"300": 12}, []string{"300", "50"}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			tmdb := &fakeTMDB{totals: tc.totals}
			if _, err := NewService(tmdb).Discover(context.Background(), tc.kind, Query{Sort: SortRating, Page: 2}); err != nil {
				t.Fatalf("Discover: %v", err)
			}
			var floors []string
			for _, e := range tmdb.endpoints {
				_, v := params(t, e)
				floors = append(floors, v.Get("vote_count.gte"))
				if v.Get("page") != "2" {
					t.Errorf("asked for page %s, want 2", v.Get("page"))
				}
			}
			if !slices.Equal(floors, tc.floors) {
				t.Errorf("vote floors asked = %v, want %v", floors, tc.floors)
			}
		})
	}
}

// Only a rating list widens. Another sort with few titles is just short.
func TestDiscover_WidensOnlyARatingList(t *testing.T) {
	tmdb := &fakeTMDB{totals: map[string]int{"20": 3}}
	if _, err := NewService(tmdb).Discover(context.Background(), Movie, Query{Sort: SortNewest}); err != nil {
		t.Fatalf("Discover: %v", err)
	}
	if len(tmdb.endpoints) != 1 {
		t.Errorf("asked TMDB %d times, want once: %v", len(tmdb.endpoints), tmdb.endpoints)
	}
}

func TestParseSort(t *testing.T) {
	cases := []struct {
		in     string
		want   Sort
		wantOK bool
	}{
		{"", SortPopular, true},
		{"popular", SortPopular, true},
		{"rating", SortRating, true},
		{"votes", SortVotes, true},
		{"newest", SortNewest, true},
		{"oldest", SortOldest, true},
		{"title", SortTitle, true},
		{"relevance", "", false},
		{"Rating", "", false},
	}
	for _, tc := range cases {
		if got, ok := ParseSort(tc.in); got != tc.want || ok != tc.wantOK {
			t.Errorf("ParseSort(%q) = %q, %v, want %q, %v", tc.in, got, ok, tc.want, tc.wantOK)
		}
	}
}
