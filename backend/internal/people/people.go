// Package people serves a person's page: who they are, from TMDB, and the
// titles in Klyvi's catalog whose stored credits name them.
package people

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"golang.org/x/time/rate"

	"klyvi-api/internal/platform/tmdb"
)

const (
	// MaxAge is how long a stored person is served before a view refetches
	// them. The nightly refresh deletes copies past the catalog age, so
	// between the two an old copy can still cover for a TMDB outage.
	MaxAge = 90 * 24 * time.Hour

	// MaxTitles caps the titles one answer carries.
	MaxTitles = 200

	// fetchTimeout keeps a slow TMDB from holding the page past the web
	// client's own limit. The stored credits answer instead.
	fetchTimeout = 4 * time.Second

	// Pages are rendered on the server, so every visitor and crawler arrives
	// from one address and a per-IP limit can't tell them apart. One budget
	// for all fetches keeps a crawl from using up TMDB calls.
	fetchesPerMinute = 10
	fetchBurst       = 40
)

var (
	// ErrNotFound means TMDB has no such person, or marks them adult.
	ErrNotFound = errors.New("person not found")
	// ErrBusy means the fetch budget is spent and nothing stored can answer.
	ErrBusy = errors.New("person fetch budget spent")
)

// Title is one catalog title a person is credited on.
type Title struct {
	MediaType  string   `json:"media_type"`
	TMDBID     int      `json:"tmdb_id"`
	Title      string   `json:"title"`
	Year       *int     `json:"year"`
	PosterPath *string  `json:"poster_path"`
	Popularity float64  `json:"popularity"`
	Roles      []string `json:"roles"`
}

// Person is what the API answers with.
type Person struct {
	ID          int     `json:"id"`
	Name        string  `json:"name"`
	KnownFor    *string `json:"known_for_department"`
	Biography   *string `json:"biography"`
	ProfilePath *string `json:"profile_path"`
	TitleCount  int     `json:"title_count"`
	Titles      []Title `json:"titles"`

	// Partial marks an answer built from stored credits because TMDB could
	// not be asked. It should not be cached for long.
	Partial bool `json:"-"`
}

// Profile is the stored part of a person: only the fields the page shows.
type Profile struct {
	ID          int       `db:"person_id"`
	Name        string    `db:"name"`
	KnownFor    *string   `db:"known_for_department"`
	Biography   *string   `db:"biography"`
	ProfilePath *string   `db:"profile_path"`
	Adult       bool      `db:"adult"`
	UpdatedAt   time.Time `db:"updated_at"`
}

// Requester is the TMDB call the service makes.
type Requester interface {
	TMDBRequest(ctx context.Context, method, endpoint string, body interface{}) (map[string]interface{}, error)
}

// Store reads the catalog and keeps one copy per person.
type Store interface {
	// Get returns the stored person, or nil.
	Get(ctx context.Context, id int) (*Profile, error)
	Put(ctx context.Context, p Profile) error
	Delete(ctx context.Context, id int) error
	// Titles returns the person's titles, most popular first, and how many
	// there are in all.
	Titles(ctx context.Context, id int) ([]Title, int, error)
	// FromCredits reads the name and photo off a stored credit, or nil.
	FromCredits(ctx context.Context, id int) (*Profile, error)
}

type Service struct {
	tmdb   Requester
	store  Store
	budget *rate.Limiter
}

func NewService(t Requester, s Store) *Service {
	return &Service{
		tmdb:   t,
		store:  s,
		budget: rate.NewLimiter(rate.Every(time.Minute/fetchesPerMinute), fetchBurst),
	}
}

// Get returns a person and their catalog titles.
func (s *Service) Get(ctx context.Context, id int) (*Person, error) {
	cached, err := s.store.Get(ctx, id)
	if err != nil {
		return nil, fmt.Errorf("read person: %w", err)
	}
	if cached != nil && cached.Adult {
		return nil, ErrNotFound
	}
	titles, total, err := s.store.Titles(ctx, id)
	if err != nil {
		return nil, fmt.Errorf("read person titles: %w", err)
	}
	if cached != nil && time.Since(cached.UpdatedAt) < MaxAge {
		return build(*cached, titles, total), nil
	}

	fresh, err := s.fetch(ctx, id)
	switch {
	case err == nil:
		// Only people the catalog names are stored, so guessed ids can't
		// grow the table.
		if total > 0 {
			if err := s.store.Put(ctx, *fresh); err != nil {
				// The answer is still good. The next view tries again.
				log.Printf("people: store %d: %v", id, err)
			}
		}
		if fresh.Adult {
			return nil, ErrNotFound
		}
		return build(*fresh, titles, total), nil
	case tmdb.IsStatus(err, http.StatusNotFound):
		if cached != nil {
			if err := s.store.Delete(ctx, id); err != nil {
				log.Printf("people: delete %d: %v", id, err)
			}
		}
		return nil, ErrNotFound
	case ctx.Err() != nil:
		return nil, ctx.Err()
	}

	// TMDB can't be asked. An older copy answers, then the stored credits.
	if !errors.Is(err, ErrBusy) {
		log.Printf("people: fetch %d failed, using what is stored: %v", id, err)
	}
	if cached != nil {
		p := build(*cached, titles, total)
		p.Partial = true
		return p, nil
	}
	credited, creditErr := s.store.FromCredits(ctx, id)
	if creditErr != nil {
		return nil, fmt.Errorf("read person from credits: %w", creditErr)
	}
	if credited == nil {
		return nil, fmt.Errorf("fetch person: %w", err)
	}
	p := build(*credited, titles, total)
	p.Partial = true
	return p, nil
}

func build(p Profile, titles []Title, total int) *Person {
	if titles == nil {
		titles = []Title{}
	}
	return &Person{
		ID:          p.ID,
		Name:        p.Name,
		KnownFor:    p.KnownFor,
		Biography:   p.Biography,
		ProfilePath: p.ProfilePath,
		TitleCount:  total,
		Titles:      titles,
	}
}

// fetch asks TMDB for one person and keeps only what the page shows.
func (s *Service) fetch(ctx context.Context, id int) (*Profile, error) {
	if !s.budget.Allow() {
		return nil, ErrBusy
	}
	ctx, cancel := context.WithTimeout(ctx, fetchTimeout)
	defer cancel()
	raw, err := s.tmdb.TMDBRequest(ctx, http.MethodGet, fmt.Sprintf("/person/%d?language=en-US", id), nil)
	if err != nil {
		return nil, err
	}
	name := text(raw, "name")
	if name == nil {
		return nil, fmt.Errorf("TMDB sent person %d without a name", id)
	}
	adult, _ := raw["adult"].(bool)
	return &Profile{
		ID:          id,
		Name:        *name,
		KnownFor:    text(raw, "known_for_department"),
		Biography:   text(raw, "biography"),
		ProfilePath: text(raw, "profile_path"),
		Adult:       adult,
		UpdatedAt:   time.Now(),
	}, nil
}

// text reads a string field, with blank as nil.
func text(raw map[string]interface{}, key string) *string {
	v, _ := raw[key].(string)
	if v = strings.TrimSpace(v); v == "" {
		return nil
	}
	return &v
}
