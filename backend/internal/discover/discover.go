// Package discover serves the catalog filtered by genre and year and put in
// one order, for Explore's filters. It is TMDB's discover, like the browse
// lists: a page passes through as TMDB returns it, less its anime on request.
package discover

import (
	"context"
	"fmt"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"time"

	"klyvi-api/internal/anime"
	"klyvi-api/internal/toprated"
)

// TMDBClient is the slice of the TMDB client discover needs.
type TMDBClient interface {
	TMDBRequest(ctx context.Context, method, endpoint string, body interface{}) (map[string]interface{}, error)
}

// Sort is the order a discover page is in.
type Sort string

const (
	SortPopular Sort = "popular" // most popular first, TMDB's default
	SortRating  Sort = "rating"  // highest rated first, among well rated titles
	SortVotes   Sort = "votes"   // most rated first
	SortNewest  Sort = "newest"  // latest release first, up to today
	SortOldest  Sort = "oldest"  // earliest release first
	SortTitle   Sort = "title"   // A to Z
)

var sorts = []Sort{SortPopular, SortRating, SortVotes, SortNewest, SortOldest, SortTitle}

// ParseSort reads a ?sort= value. Empty is SortPopular.
func ParseSort(s string) (Sort, bool) {
	if s == "" {
		return SortPopular, true
	}
	if v := Sort(s); slices.Contains(sorts, v) {
		return v, true
	}
	return "", false
}

// Year bounds a range may name. The first films date from the 1870s, and a
// range may reach a few years ahead for titles already announced.
const (
	MinYear = 1870
	MaxYear = 2100
)

// MaxGenres caps how many genres one query may require.
const MaxGenres = 8

// tmdbMaxPage is TMDB's hard upper bound on the page parameter.
const tmdbMaxPage = 500

// Kind is one of the two catalogs, films or series. Their TMDB fields and
// genre ids differ, and so do their vote counts, since series draw far fewer
// votes than films.
type Kind struct {
	name      string
	path      string
	dateField string
	titleSort string
	genres    map[int]bool
	// ratingFloor is the least votes a title needs to be ranked by rating,
	// so a fan voted 8.8 from 400 votes does not open the list.
	ratingFloor int
	// wideRatingFloor stands in for ratingFloor when a filter is too narrow
	// for it to fill a list, such as westerns of the 1970s.
	wideRatingFloor int
	// floor is the least votes for every other sort but popular, so date
	// and title orders open on real titles, not empty stubs.
	floor int
	// without is the genres always left out, as the top lists do.
	without string
}

// Movie is TMDB's film catalog.
var Movie = Kind{
	name:      "film",
	path:      "/discover/movie",
	dateField: "primary_release_date",
	titleSort: "title.asc",
	genres: set(28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648,
		10749, 878, 10770, 53, 10752, 37),
	ratingFloor:     1000,
	wideRatingFloor: 200,
	floor:           20,
}

// TV is TMDB's series catalog, without talk, news, reality and soap.
var TV = Kind{
	name:      "series",
	path:      "/discover/tv",
	dateField: "first_air_date",
	titleSort: "name.asc",
	genres: set(10759, 16, 35, 80, 99, 18, 10751, 10762, 9648, 10765, 10768,
		37),
	ratingFloor:     300,
	wideRatingFloor: 50,
	floor:           10,
	without:         toprated.WithoutTVGenres(),
}

func set(ids ...int) map[int]bool {
	m := make(map[int]bool, len(ids))
	for _, id := range ids {
		m[id] = true
	}
	return m
}

// HasGenre reports whether id is a genre this catalog offers.
func (k Kind) HasGenre(id int) bool { return k.genres[id] }

// Name is how a message names one title of this kind: film or series.
func (k Kind) Name() string { return k.name }

// Query is one discover request. A zero year leaves that end of the range
// open.
type Query struct {
	Genres    []int // every one must match
	YearFrom  int
	YearTo    int
	Sort      Sort
	Page      int // clamped to 1..500
	WithAnime bool
}

// Service reads discover pages from TMDB.
type Service struct {
	client TMDBClient
	now    func() time.Time
}

// NewService reads discover pages through client.
func NewService(client TMDBClient) *Service {
	return &Service{client: client, now: time.Now}
}

// enoughRated is the fewest titles a rating list holds at the higher floor
// before it widens to the lower one: two pages.
const enoughRated = 40

// Discover returns one page of kind's catalog as q asks.
//
// A rating list reads the higher vote floor first, and widens to the lower
// one when fewer than enoughRated titles clear it. TMDB counts the whole
// list on every page, so each page of one query makes the same choice.
func (s *Service) Discover(ctx context.Context, kind Kind, q Query) (map[string]any, error) {
	now := s.now()
	resp, err := s.fetch(ctx, kind.endpoint(q, now, false))
	if err == nil && q.Sort == SortRating && total(resp) < enoughRated {
		resp, err = s.fetch(ctx, kind.endpoint(q, now, true))
	}
	if err != nil {
		return nil, fmt.Errorf("discover %s: %w", kind.path, err)
	}
	if q.WithAnime {
		return resp, nil
	}
	return anime.Drop(resp), nil
}

func (s *Service) fetch(ctx context.Context, endpoint string) (map[string]any, error) {
	return s.client.TMDBRequest(ctx, "GET", endpoint, nil)
}

// total is how many titles TMDB says the whole list holds.
func total(resp map[string]any) int {
	n, _ := resp["total_results"].(float64)
	return int(n)
}

// endpoint builds the TMDB path for q. The parameters encode in key order,
// so one query is always one cache key. wide asks a rating list for the
// lower vote floor.
func (k Kind) endpoint(q Query, now time.Time, wide bool) string {
	if q.Sort == "" {
		q.Sort = SortPopular
	}
	v := url.Values{}
	v.Set("include_adult", "false")
	v.Set("language", "en-US")
	v.Set("page", strconv.Itoa(min(max(q.Page, 1), tmdbMaxPage)))
	if k.without != "" {
		v.Set("without_genres", k.without)
	}
	if len(q.Genres) > 0 {
		ids := make([]string, len(q.Genres))
		for i, g := range q.Genres {
			ids[i] = strconv.Itoa(g)
		}
		// A comma asks TMDB for titles with every genre, a pipe for any.
		v.Set("with_genres", strings.Join(ids, ","))
	}

	var sortBy string
	floor := k.floor
	switch q.Sort {
	case SortRating:
		sortBy, floor = "vote_average.desc", k.ratingFloor
		if wide {
			floor = k.wideRatingFloor
		}
	case SortVotes:
		sortBy = "vote_count.desc"
	case SortNewest:
		sortBy = k.dateField + ".desc"
	case SortOldest:
		sortBy = k.dateField + ".asc"
	case SortTitle:
		sortBy = k.titleSort
	default: // SortPopular
		sortBy, floor = "popularity.desc", 0
	}
	v.Set("sort_by", sortBy)
	if floor > 0 {
		v.Set("vote_count.gte", strconv.Itoa(floor))
	}

	if q.YearFrom > 0 {
		v.Set(k.dateField+".gte", fmt.Sprintf("%04d-01-01", q.YearFrom))
	}
	// Popular may hold an announced title. Every other order stops at
	// today, so newest opens on what is out, not on next year's slate.
	var to string
	if q.YearTo > 0 {
		to = fmt.Sprintf("%04d-12-31", q.YearTo)
	}
	if q.Sort != SortPopular {
		if today := now.UTC().Format(time.DateOnly); to == "" || today < to {
			to = today
		}
	}
	if to != "" {
		v.Set(k.dateField+".lte", to)
	}
	return k.path + "?" + v.Encode()
}
