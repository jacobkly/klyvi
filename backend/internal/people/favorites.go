package people

import (
	"context"
	"errors"
	"log"
	"time"

	"github.com/google/uuid"
)

const (
	// maxFavorites caps one user's list.
	maxFavorites = 500
	// maxNameLookups caps the TMDB calls one list read can make, for people
	// whose stored copy was pruned and who are in no title's credits.
	maxNameLookups = 5
)

// ErrFull means the user already has maxFavorites people.
var ErrFull = errors.New("favorite people list is full")

// Favorite is one person a user marked, as the list shows them.
type Favorite struct {
	ID          int       `json:"id" db:"person_id"`
	Name        string    `json:"name" db:"name"`
	ProfilePath *string   `json:"profile_path" db:"profile_path"`
	KnownFor    *string   `json:"known_for_department" db:"known_for_department"`
	FavoritedAt time.Time `json:"favorited_at" db:"created_at"`
}

// FavoriteStore keeps who favorited whom.
type FavoriteStore interface {
	// ListFavorites returns a user's people, newest first. Name is empty
	// when nothing stored holds one.
	ListFavorites(ctx context.Context, userID uuid.UUID) ([]Favorite, error)
	// AddFavorite returns ErrFull when the user has limit people and this
	// isn't one of them.
	AddFavorite(ctx context.Context, userID uuid.UUID, personID, limit int) error
	RemoveFavorite(ctx context.Context, userID uuid.UUID, personID int) error
}

// FeedInvalidator drops a user's cached feed. *reco.FeedCache satisfies it.
type FeedInvalidator interface {
	Invalidate(userID uuid.UUID)
}

// Favorites is the favorite people feature: a person from Service, marked by
// a user.
type Favorites struct {
	people *Service
	store  FavoriteStore
	feed   FeedInvalidator
}

func NewFavorites(people *Service, store FavoriteStore) *Favorites {
	return &Favorites{people: people, store: store}
}

// WithFeedInvalidator drops the user's cached feed after each write.
func (f *Favorites) WithFeedInvalidator(feed FeedInvalidator) *Favorites {
	f.feed = feed
	return f
}

// List returns the user's people, newest first, never nil.
func (f *Favorites) List(ctx context.Context, userID uuid.UUID) ([]Favorite, error) {
	rows, err := f.store.ListFavorites(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := make([]Favorite, 0, len(rows))
	lookups := 0
	for _, fav := range rows {
		if fav.Name == "" {
			if lookups == maxNameLookups {
				continue
			}
			lookups++
			p, err := f.people.get(ctx, fav.ID, true)
			if err != nil {
				if !errors.Is(err, ErrNotFound) && !errors.Is(err, ErrBusy) {
					log.Printf("people: name favorite %d: %v", fav.ID, err)
				}
				continue
			}
			fav.Name, fav.ProfilePath, fav.KnownFor = p.Name, p.ProfilePath, p.KnownFor
		}
		out = append(out, fav)
	}
	return out, nil
}

// Add marks a person, checking first that they exist. Marking someone twice
// keeps the first date.
func (f *Favorites) Add(ctx context.Context, userID uuid.UUID, personID int) error {
	if _, err := f.people.get(ctx, personID, true); err != nil {
		return err
	}
	if err := f.store.AddFavorite(ctx, userID, personID, maxFavorites); err != nil {
		return err
	}
	f.changed(userID)
	return nil
}

// Remove unmarks a person. Someone who wasn't marked is not an error.
func (f *Favorites) Remove(ctx context.Context, userID uuid.UUID, personID int) error {
	if err := f.store.RemoveFavorite(ctx, userID, personID); err != nil {
		return err
	}
	f.changed(userID)
	return nil
}

func (f *Favorites) changed(userID uuid.UUID) {
	if f.feed != nil {
		f.feed.Invalidate(userID)
	}
}
