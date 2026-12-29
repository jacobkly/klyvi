package people

import (
	"context"
	"errors"
	"net/http"

	"github.com/google/uuid"

	"klyvi-api/internal/platform/http/middleware"
	"klyvi-api/internal/platform/http/response"
)

// FavoritesAPI serves the caller's favorite people.
type FavoritesAPI struct {
	favorites *Favorites
}

func NewFavoritesAPI(favorites *Favorites) *FavoritesAPI {
	return &FavoritesAPI{favorites: favorites}
}

// List serves GET /v1/favorites/people.
func (a *FavoritesAPI) List(w http.ResponseWriter, r *http.Request) {
	userID, ok := middleware.UserUUIDFromContext(r.Context())
	if !ok {
		response.WriteError(w, http.StatusUnauthorized, "no user in context")
		return
	}
	list, err := a.favorites.List(r.Context(), userID)
	if err != nil {
		writeError(w, err)
		return
	}
	response.WriteSuccess(w, http.StatusOK, "v1", middleware.StatsFromContext(r.Context()),
		map[string][]Favorite{"people": list})
}

// Add serves PUT /v1/favorites/people/{id}.
func (a *FavoritesAPI) Add(w http.ResponseWriter, r *http.Request) {
	a.write(w, r, a.favorites.Add)
}

// Remove serves DELETE /v1/favorites/people/{id}.
func (a *FavoritesAPI) Remove(w http.ResponseWriter, r *http.Request) {
	a.write(w, r, a.favorites.Remove)
}

func (a *FavoritesAPI) write(w http.ResponseWriter, r *http.Request, do func(context.Context, uuid.UUID, int) error) {
	userID, ok := middleware.UserUUIDFromContext(r.Context())
	if !ok {
		response.WriteError(w, http.StatusUnauthorized, "no user in context")
		return
	}
	id, ok := personID(r)
	if !ok {
		response.WriteError(w, http.StatusBadRequest, "invalid id")
		return
	}
	err := do(r.Context(), userID, id)
	if errors.Is(err, ErrFull) {
		response.WriteError(w, http.StatusConflict, "favorite people list is full")
		return
	}
	if err != nil {
		writeError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
