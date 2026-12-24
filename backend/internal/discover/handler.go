package discover

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"slices"
	"strconv"
	"strings"

	"klyvi-api/internal/anime"
	"klyvi-api/internal/platform/http/middleware"
	"klyvi-api/internal/platform/http/response"
)

// Discoverer reads one discover page.
type Discoverer interface {
	Discover(ctx context.Context, kind Kind, q Query) (map[string]any, error)
}

// API serves one kind's discover route.
type API struct {
	svc  Discoverer
	kind Kind
}

// NewAPI serves discover for Movie or TV.
func NewAPI(svc Discoverer, kind Kind) *API {
	return &API{svc: svc, kind: kind}
}

// Get serves GET /v1/discover/{movie,tv}?genres=&year_from=&year_to=&sort=
// &page=&anime= (public).
func (a *API) Get(w http.ResponseWriter, r *http.Request) {
	q, msg := a.parse(r)
	if msg != "" {
		response.WriteError(w, http.StatusBadRequest, msg)
		return
	}
	data, err := a.svc.Discover(r.Context(), a.kind, q)
	if err != nil {
		log.Printf("discover: %v", err)
		response.WriteError(w, http.StatusInternalServerError, "internal server error")
		return
	}
	response.WriteSuccess(w, http.StatusOK, "v1", middleware.StatsFromContext(r.Context()), data)
}

// parse reads the query, or says what is wrong with it.
func (a *API) parse(r *http.Request) (Query, string) {
	v := r.URL.Query()
	var q Query

	if raw := v.Get("genres"); raw != "" {
		for _, part := range strings.Split(raw, ",") {
			id, err := strconv.Atoi(strings.TrimSpace(part))
			if err != nil || id <= 0 {
				return q, "genres must be comma separated genre ids"
			}
			if !a.kind.HasGenre(id) {
				return q, fmt.Sprintf("genre %d is not a %s genre", id, a.kind.Name())
			}
			if !slices.Contains(q.Genres, id) {
				q.Genres = append(q.Genres, id)
			}
		}
		if len(q.Genres) > MaxGenres {
			return q, fmt.Sprintf("genres may name at most %d genres", MaxGenres)
		}
	}

	var ok bool
	if q.YearFrom, ok = year(v.Get("year_from")); !ok {
		return q, fmt.Sprintf("year_from must be a year from %d to %d", MinYear, MaxYear)
	}
	if q.YearTo, ok = year(v.Get("year_to")); !ok {
		return q, fmt.Sprintf("year_to must be a year from %d to %d", MinYear, MaxYear)
	}
	if q.YearFrom > 0 && q.YearTo > 0 && q.YearFrom > q.YearTo {
		return q, "year_from must not be after year_to"
	}

	if q.Sort, ok = ParseSort(v.Get("sort")); !ok {
		return q, "sort must be popular, rating, votes, newest, oldest, or title"
	}
	if q.WithAnime, ok = anime.Param(v.Get("anime")); !ok {
		return q, "anime must be true or false"
	}
	// Absent or non-numeric page falls back to 1, and the range clamps, as
	// the browse lists do, since a clamped page beats a 400 mid scroll.
	q.Page, _ = strconv.Atoi(v.Get("page"))
	return q, ""
}

// year reads an optional year. Empty is 0, an open end.
func year(s string) (int, bool) {
	if s == "" {
		return 0, true
	}
	y, err := strconv.Atoi(s)
	if err != nil || y < MinYear || y > MaxYear {
		return 0, false
	}
	return y, true
}
