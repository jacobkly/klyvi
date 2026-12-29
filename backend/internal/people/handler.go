package people

import (
	"context"
	"errors"
	"log"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"

	"klyvi-api/internal/platform/http/middleware"
	"klyvi-api/internal/platform/http/response"
)

// partialCache is the Cache-Control for an answer TMDB could not complete, so
// a missing biography doesn't stay missing for a day.
const partialCache = "public, max-age=60"

// Getter looks up one person.
type Getter interface {
	Get(ctx context.Context, id int) (*Person, error)
}

// API serves the person route.
type API struct {
	getter Getter
}

func NewAPI(getter Getter) *API {
	return &API{getter: getter}
}

// Get serves GET /v1/people/{id} (public): a person and their titles in the
// catalog.
func (a *API) Get(w http.ResponseWriter, r *http.Request) {
	id, ok := personID(r)
	if !ok {
		response.WriteError(w, http.StatusBadRequest, "invalid id")
		return
	}
	p, err := a.getter.Get(r.Context(), id)
	if err != nil {
		writeError(w, err)
		return
	}
	if p.Partial {
		w.Header().Set("Cache-Control", partialCache)
	}
	response.WriteSuccess(w, http.StatusOK, "v1",
		middleware.StatsFromContext(r.Context()), p)
}

// personID reads the {id} path segment.
func personID(r *http.Request) (int, bool) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 32)
	return int(id), err == nil && id > 0
}

// writeError answers a failed lookup. An unexpected error is logged and the
// client gets generic text.
func writeError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, ErrNotFound):
		response.WriteError(w, http.StatusNotFound, "person not found")
	case errors.Is(err, ErrBusy):
		w.Header().Set("Retry-After", "60")
		response.WriteError(w, http.StatusTooManyRequests, "too many requests")
	default:
		log.Printf("people: %v", err)
		response.WriteError(w, http.StatusInternalServerError, "internal server error")
	}
}
