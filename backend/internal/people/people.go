// Package people serves a person's page: who they are, from TMDB, and the
// titles in Klyvi's catalog whose stored credits name them.
package people

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"slices"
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

	// maxAliases caps the other names kept. TMDB lists a name once per script.
	maxAliases = 10
)

var (
	// ErrNotFound means TMDB has no such person, or marks them adult.
	ErrNotFound = errors.New("person not found")
	// ErrBusy means the fetch budget is spent and nothing stored can answer.
	ErrBusy = errors.New("person fetch budget spent")
)

// Title is one catalog title a person is credited on.
type Title struct {
	MediaType   string  `json:"media_type"`
	TMDBID      int     `json:"tmdb_id"`
	Title       string  `json:"title"`
	Year        *int    `json:"year"`
	ReleaseDate *string `json:"release_date"`
	PosterPath  *string `json:"poster_path"`
	Popularity  float64 `json:"popularity"`
	VoteAverage float64 `json:"vote_average"`
	VoteCount   int     `json:"vote_count"`
	Roles       []Role  `json:"roles"`

	// BackdropPath feeds the person's own backdrop, so titles don't carry it.
	BackdropPath *string `json:"-"`
}

// The kinds of work a role belongs to.
const (
	Acting    = "acting"
	Directing = "directing"
	Writing   = "writing"
	OtherCrew = "crew"
)

// Role is one thing a person did on a title. Name is the character for acting
// and the job for the rest, nil for an unnamed part.
type Role struct {
	Kind string  `json:"kind"`
	Name *string `json:"name"`
}

// jobKind sorts a crew job into a kind.
func jobKind(job string) string {
	switch job {
	case "Director":
		return Directing
	case "Screenplay", "Writer", "Story", "Novel", "Author", "Creator":
		return Writing
	}
	return OtherCrew
}

// Person is what the API answers with.
type Person struct {
	ID           int      `json:"id"`
	Name         string   `json:"name"`
	KnownFor     *string  `json:"known_for_department"`
	Biography    *string  `json:"biography"`
	ProfilePath  *string  `json:"profile_path"`
	BackdropPath *string  `json:"backdrop_path"`
	Birthday     *string  `json:"birthday"`
	Deathday     *string  `json:"deathday"`
	PlaceOfBirth *string  `json:"place_of_birth"`
	AlsoKnownAs  []string `json:"also_known_as"`
	IMDbID       *string  `json:"imdb_id"`
	TitleCount   int      `json:"title_count"`
	Titles       []Title  `json:"titles"`

	// Partial marks an answer built from stored credits because TMDB could
	// not be asked. It should not be cached for long.
	Partial bool `json:"-"`
}

// Profile is the stored part of a person: only the fields the page shows.
// The dates are plain days, "1970-07-30".
type Profile struct {
	ID           int       `db:"person_id"`
	Name         string    `db:"name"`
	KnownFor     *string   `db:"known_for_department"`
	Biography    *string   `db:"biography"`
	ProfilePath  *string   `db:"profile_path"`
	Birthday     *string   `db:"birthday"`
	Deathday     *string   `db:"deathday"`
	PlaceOfBirth *string   `db:"place_of_birth"`
	AlsoKnownAs  []string  `db:"-"`
	IMDbID       *string   `db:"imdb_id"`
	Adult        bool      `db:"adult"`
	UpdatedAt    time.Time `db:"updated_at"`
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
	return s.get(ctx, id, false)
}

// get is Get, storing a fetched person even without a catalog title when keep
// is set.
func (s *Service) get(ctx context.Context, id int, keep bool) (*Person, error) {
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
		// Only people the catalog names, or a user favorites, are stored, so
		// guessed ids can't grow the table.
		if total > 0 || keep {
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
	aliases := p.AlsoKnownAs
	if aliases == nil {
		aliases = []string{}
	}
	return &Person{
		ID:           p.ID,
		Name:         p.Name,
		KnownFor:     p.KnownFor,
		Biography:    p.Biography,
		ProfilePath:  p.ProfilePath,
		BackdropPath: backdrop(p.KnownFor, titles),
		Birthday:     p.Birthday,
		Deathday:     p.Deathday,
		PlaceOfBirth: p.PlaceOfBirth,
		AlsoKnownAs:  aliases,
		IMDbID:       p.IMDbID,
		TitleCount:   total,
		Titles:       titles,
	}
}

// backdrop picks a title's backdrop for the person, since TMDB has no banner
// for people: their most popular film in the work they are known for, then any
// title in that work, then any title at all. Titles come most popular first.
func backdrop(knownFor *string, titles []Title) *string {
	kind := ""
	if knownFor != nil {
		switch *knownFor {
		case "Acting":
			kind = Acting
		case "Directing":
			kind = Directing
		case "Writing":
			kind = Writing
		default:
			kind = OtherCrew
		}
	}
	var inKind, first *string
	for _, t := range titles {
		if t.BackdropPath == nil {
			continue
		}
		if first == nil {
			first = t.BackdropPath
		}
		if !slices.ContainsFunc(t.Roles, func(r Role) bool { return r.Kind == kind && !asSelf(r) }) {
			continue
		}
		if t.MediaType == "movie" {
			return t.BackdropPath
		}
		if inKind == nil {
			inKind = t.BackdropPath
		}
	}
	if inKind != nil {
		return inKind
	}
	return first
}

// asSelf reports a talk show or documentary appearance, which TMDB lists as
// acting.
func asSelf(r Role) bool {
	if r.Kind != Acting || r.Name == nil {
		return false
	}
	name := strings.ToLower(*r.Name)
	return strings.HasPrefix(name, "self") || strings.HasPrefix(name, "himself") ||
		strings.HasPrefix(name, "herself") || strings.HasPrefix(name, "themselves")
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
		ID:           id,
		Name:         *name,
		KnownFor:     text(raw, "known_for_department"),
		Biography:    text(raw, "biography"),
		ProfilePath:  text(raw, "profile_path"),
		Birthday:     day(raw, "birthday"),
		Deathday:     day(raw, "deathday"),
		PlaceOfBirth: text(raw, "place_of_birth"),
		AlsoKnownAs:  aliases(raw, *name),
		IMDbID:       imdbID(raw),
		Adult:        adult,
		UpdatedAt:    time.Now(),
	}, nil
}

// day reads a date field, with anything but a full date as nil.
func day(raw map[string]interface{}, key string) *string {
	v := text(raw, key)
	if v == nil {
		return nil
	}
	if _, err := time.Parse(time.DateOnly, *v); err != nil {
		return nil
	}
	return v
}

// imdbID reads the IMDb id. The page builds a link from it, so anything that
// isn't shaped like one is dropped.
func imdbID(raw map[string]interface{}) *string {
	v := text(raw, "imdb_id")
	if v == nil || len(*v) < 3 || !strings.HasPrefix(*v, "nm") || strings.Trim((*v)[2:], "0123456789") != "" {
		return nil
	}
	return v
}

// aliases reads the other names, without blanks, repeats or the name itself.
func aliases(raw map[string]interface{}, name string) []string {
	list, _ := raw["also_known_as"].([]interface{})
	out := []string{}
	for _, entry := range list {
		v, _ := entry.(string)
		if v = strings.TrimSpace(v); v == "" || strings.EqualFold(v, name) || slices.Contains(out, v) {
			continue
		}
		if out = append(out, v); len(out) == maxAliases {
			break
		}
	}
	return out
}

// text reads a string field, with blank as nil.
func text(raw map[string]interface{}, key string) *string {
	v, _ := raw[key].(string)
	if v = strings.TrimSpace(v); v == "" {
		return nil
	}
	return &v
}
