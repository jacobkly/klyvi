package discover

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
)

type recordingDiscoverer struct {
	kind Kind
	q    Query
	err  error
}

func (r *recordingDiscoverer) Discover(_ context.Context, kind Kind, q Query) (map[string]any, error) {
	r.kind, r.q = kind, q
	if r.err != nil {
		return nil, r.err
	}
	return map[string]any{"page": float64(1), "results": []any{}}, nil
}

func serve(t *testing.T, api *API, query string) *httptest.ResponseRecorder {
	t.Helper()
	rec := httptest.NewRecorder()
	api.Get(rec, httptest.NewRequest(http.MethodGet, "/v1/discover/x"+query, nil))
	return rec
}

func TestGet_ReadsTheQuery(t *testing.T) {
	cases := []struct {
		name  string
		kind  Kind
		query string
		want  Query
	}{
		{"nothing set", Movie, "", Query{Sort: SortPopular, WithAnime: true}},
		{
			"every part", Movie, "?genres=10749,35&year_from=1970&year_to=1979&sort=rating&page=3&anime=false",
			Query{Genres: []int{10749, 35}, YearFrom: 1970, YearTo: 1979, Sort: SortRating, Page: 3},
		},
		{"a genre named twice counts once", Movie, "?genres=18,18,80", Query{Genres: []int{18, 80}, Sort: SortPopular, WithAnime: true}},
		{"spaces around ids", TV, "?genres=10765,%2010759", Query{Genres: []int{10765, 10759}, Sort: SortPopular, WithAnime: true}},
		{"one year on its own", TV, "?year_from=2010", Query{YearFrom: 2010, Sort: SortPopular, WithAnime: true}},
		{"the same year at both ends", Movie, "?year_from=1999&year_to=1999", Query{YearFrom: 1999, YearTo: 1999, Sort: SortPopular, WithAnime: true}},
		{"a page that is not a number is page 1", Movie, "?page=x", Query{Sort: SortPopular, WithAnime: true}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			svc := &recordingDiscoverer{}
			rec := serve(t, NewAPI(svc, tc.kind), tc.query)
			if rec.Code != http.StatusOK {
				t.Fatalf("status = %d: %s", rec.Code, rec.Body)
			}
			if svc.kind.path != tc.kind.path {
				t.Errorf("kind = %q, want %q", svc.kind.path, tc.kind.path)
			}
			got := svc.q
			if !slices.Equal(got.Genres, tc.want.Genres) || got.YearFrom != tc.want.YearFrom ||
				got.YearTo != tc.want.YearTo || got.Sort != tc.want.Sort || got.Page != tc.want.Page ||
				got.WithAnime != tc.want.WithAnime {
				t.Errorf("query = %+v, want %+v", got, tc.want)
			}
		})
	}
}

func TestGet_RejectsABadQuery(t *testing.T) {
	cases := []struct {
		name  string
		kind  Kind
		query string
		want  string
	}{
		{"a genre that is not a number", Movie, "?genres=romance", "genres must be"},
		{"an empty genre", Movie, "?genres=18,", "genres must be"},
		{"a series genre on films", Movie, "?genres=10765", "genre 10765 is not a film genre"},
		{"a film genre on series", TV, "?genres=10749", "genre 10749 is not a series genre"},
		{"reality is left out of series", TV, "?genres=10764", "genre 10764 is not a series genre"},
		{"too many genres", Movie, "?genres=28,12,16,35,80,99,18,10751,14", "at most 8"},
		{"a year that is not a number", Movie, "?year_from=the70s", "year_from must be"},
		{"a year too early", Movie, "?year_from=1800", "year_from must be"},
		{"a year too late", TV, "?year_to=3000", "year_to must be"},
		{"a range the wrong way round", Movie, "?year_from=1990&year_to=1980", "year_from must not be after year_to"},
		{"an unknown sort", Movie, "?sort=relevance", "sort must be"},
		{"anime that is not a boolean", TV, "?anime=maybe", "anime must be"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			svc := &recordingDiscoverer{}
			rec := serve(t, NewAPI(svc, tc.kind), tc.query)
			if rec.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, want 400: %s", rec.Code, rec.Body)
			}
			var body struct {
				Error string `json:"error"`
			}
			if err := json.NewDecoder(rec.Body).Decode(&body); err != nil {
				t.Fatalf("decode: %v", err)
			}
			if !strings.Contains(body.Error, tc.want) {
				t.Errorf("error = %q, want it to hold %q", body.Error, tc.want)
			}
			if svc.kind.path != "" {
				t.Error("a bad query reached TMDB")
			}
		})
	}
}

func TestGet_HidesTheUpstreamError(t *testing.T) {
	svc := &recordingDiscoverer{err: errors.New("GET https://api.themoviedb.org/3/discover/movie: 503")}
	rec := serve(t, NewAPI(svc, Movie), "")
	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want 500", rec.Code)
	}
	if strings.Contains(rec.Body.String(), "themoviedb") {
		t.Errorf("body leaks the upstream: %s", rec.Body)
	}
}
