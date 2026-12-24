package rankings

import (
	"context"
	"net/http"
	"strconv"

	"klyvi-api/internal/anime"
	"klyvi-api/internal/platform/http/middleware"
	"klyvi-api/internal/platform/http/response"
)

type API struct {
	service *Service
}

func NewAPI(service *Service) *API {
	return &API{service: service}
}

// Movies — GET /v1/rankings/movies?page=N&anime=false (public). One page of
// the top movies, 100 to a page, ten pages deep, with or without anime.
func (a *API) Movies(w http.ResponseWriter, r *http.Request) {
	a.list(w, r, a.service.Movies)
}

// TV — GET /v1/rankings/tv?page=N (public). One page of the top TV series.
func (a *API) TV(w http.ResponseWriter, r *http.Request) {
	a.list(w, r, a.service.TV)
}

func (a *API) list(w http.ResponseWriter, r *http.Request, load func(context.Context, int, bool) ([]Ranking, error)) {
	page := 1
	if v := r.URL.Query().Get("page"); v != "" {
		n, err := strconv.Atoi(v)
		if err != nil || n < 1 || n > MaxPage {
			response.WriteError(w, http.StatusBadRequest,
				"page must be from 1 to "+strconv.Itoa(MaxPage))
			return
		}
		page = n
	}
	withAnime, ok := anime.Param(r.URL.Query().Get("anime"))
	if !ok {
		response.WriteError(w, http.StatusBadRequest, "anime must be true or false")
		return
	}
	rankings, err := load(r.Context(), page, withAnime)
	if err != nil {
		response.WriteError(w, http.StatusBadGateway, "could not load rankings")
		return
	}
	if rankings == nil {
		rankings = []Ranking{}
	}
	response.WriteSuccess(w, http.StatusOK, "v1",
		middleware.StatsFromContext(r.Context()), rankings)
}
