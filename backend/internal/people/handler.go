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
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 32)
	if err != nil || id <= 0 {
		response.WriteError(w, http.StatusBadRequest, "invalid id")
		return
	}
	p, err := a.getter.Get(r.Context(), int(id))
	if errors.Is(err, ErrNotFound) {
		response.WriteError(w, http.StatusNotFound, "person not found")
		return
	}
	if errors.Is(err, ErrBusy) {
		w.Header().Set("Retry-After", "60")
		response.WriteError(w, http.StatusTooManyRequests, "too many requests")
		return
	}
	if err != nil {
		log.Printf("people: %v", err)
		response.WriteError(w, http.StatusInternalServerError, "internal server error")
		return
	}
	if p.Partial {
		w.Header().Set("Cache-Control", partialCache)
	}
	response.WriteSuccess(w, http.StatusOK, "v1",
		middleware.StatsFromContext(r.Context()), p)
}
