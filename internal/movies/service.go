package movies

import (
	"context"
	"fmt"
	"log"
	"net/http"

	"klyvi-api/internal/anime"
	"klyvi-api/internal/platform/tmdb"
	"klyvi-api/internal/toprated"
)

// TMDBClient is the external data boundary for the movies service.
// The service only needs "something that can make TMDB requests", so it
// depends on this small behavior contract instead of a concrete client type.
//
// In production, `internal/platform/tmdb.Client` satisfies this interface.
// In tests, a fake implementation can be passed in to avoid real HTTP calls.
type TMDBClient interface {
	TMDBRequest(ctx context.Context, method, endpoint string, body interface{}) (map[string]interface{}, error)
}

// MovieRepository is the persistence boundary for the movies service.
// It describes only the repository operations that the service actually uses.
//
// Keeping this interface in the consumer package is idiomatic Go: the service
// defines the dependency shape it needs, and the concrete repository simply
// satisfies that contract.
type MovieRepository interface {
	GetByTMDBID(ctx context.Context, tmdbID int) (*Movie, error)
	GetMovieIDByMediaID(ctx context.Context, mediaID int) (int, error)
	InsertMovie(ctx context.Context, movie *Movie) error
	EnsureMediaIndex(ctx context.Context, movieID int) error
	GetCollectionIDByMovieID(ctx context.Context, movieID int) (int, error)
	GetCollectionByCollectionID(ctx context.Context, collectionID int) ([]MovieCollection, error)
	InsertMovieCollectionBatch(ctx context.Context, entries []MovieCollection) error
	ReplaceMovie(ctx context.Context, movie *Movie) error
	DeleteMovie(ctx context.Context, movieID int) error
	ReplaceCollection(ctx context.Context, collectionID int, parts []MovieCollection) error
	DeleteCollection(ctx context.Context, collectionID int) error
}

type Service struct {
	client TMDBClient
	repo   MovieRepository
}

// NewService wires the movies service to its external boundaries.
// Accepting interfaces here keeps the service easy to test and lets the
// concrete TMDB/DB implementations change without rewriting service logic.
func NewService(client TMDBClient, repo MovieRepository) *Service {
	return &Service{
		client: client,
		repo:   repo,
	}
}

func (s *Service) GetMovieById(ctx context.Context, id int, idType string) (*Movie, error) {
	var movieID int

	switch idType {
	case "tmdb":
		movieID = id

	case "media":
		var err error
		movieID, err = s.repo.GetMovieIDByMediaID(ctx, id)
		if err != nil {
			return nil, err
		}
		if movieID == 0 {
			return nil, ErrMovieNotFound
		}

	default:
		return nil, ErrInvalidIDType
	}

	movie, err := s.repo.GetByTMDBID(ctx, movieID)
	if err != nil {
		return nil, err
	}
	// A row cached from a search hit has no credits or keywords, and one
	// cached before the extras has no rating or trailer. Treat either as a
	// miss so the detail view fills it in, but keep it as a fallback.
	if movie != nil && movie.Credits != nil && movie.HasExtras {
		return movie, nil
	}

	raw, err := s.client.TMDBRequest(
		ctx,
		"GET",
		detailEndpoint(movieID),
		nil,
	)
	if err != nil {
		if movie != nil {
			log.Printf("serving search-cached movie %d without detail: %v", movieID, err)
			return movie, nil
		}
		return nil, err
	}

	normalized := NormalizeTMDBMovie(raw)
	// InsertMovie never overwrites a full row, so one missing only its
	// extras is replaced instead.
	store := s.repo.InsertMovie
	if movie != nil && movie.Credits != nil {
		store = s.repo.ReplaceMovie
	}
	if err := store(ctx, normalized); err != nil {
		return nil, err
	}

	if err := s.repo.EnsureMediaIndex(ctx, movieID); err != nil {
		log.Printf("best-effort EnsureMediaIndex failed for movie %d: %v", movieID, err)
	}

	return normalized, nil
}

// detailEndpoint is the TMDB detail request for a movie, with everything the
// cache stores appended.
func detailEndpoint(movieID int) string {
	return fmt.Sprintf("/movie/%d?language=en-US&append_to_response=%s", movieID, tmdb.MovieDetailAppend)
}

// EnsureCached fetches and persists a movie's full detail (title, poster,
// genres, keywords, credits) via the normal cache-then-fetch path if it is not
// already cached. Callers that only need the catalog row to exist — e.g. the
// importer, so a matched film renders in the library and carries reco features
// instead of landing as an "Untitled", signal-less row — use this instead of
// GetMovieById to avoid coupling to the Movie type. Idempotent.
func (s *Service) EnsureCached(ctx context.Context, tmdbID int) error {
	_, err := s.GetMovieById(ctx, tmdbID, "tmdb")
	return err
}

// RefreshMovie refetches a cached movie from TMDB and overwrites the cached
// row. TMDB's terms cap how long its data may be cached, so a movie TMDB no
// longer has is deleted rather than kept, and removed reports that.
func (s *Service) RefreshMovie(ctx context.Context, movieID int) (removed bool, err error) {
	raw, err := s.client.TMDBRequest(
		ctx,
		"GET",
		detailEndpoint(movieID),
		nil,
	)
	if tmdb.IsStatus(err, http.StatusNotFound) {
		if err := s.repo.DeleteMovie(ctx, movieID); err != nil {
			return false, fmt.Errorf("delete movie %d: %w", movieID, err)
		}
		return true, nil
	}
	if err != nil {
		return false, fmt.Errorf("fetch movie %d: %w", movieID, err)
	}
	if err := s.repo.ReplaceMovie(ctx, NormalizeTMDBMovie(raw)); err != nil {
		return false, fmt.Errorf("replace movie %d: %w", movieID, err)
	}
	return false, nil
}

// RefreshCollection refetches a cached collection from TMDB and replaces its
// parts, or deletes it when TMDB no longer has it.
func (s *Service) RefreshCollection(ctx context.Context, collectionID int) (removed bool, err error) {
	raw, err := s.client.TMDBRequest(
		ctx,
		"GET",
		fmt.Sprintf("/collection/%d?language=en-US", collectionID),
		nil,
	)
	if tmdb.IsStatus(err, http.StatusNotFound) {
		if err := s.repo.DeleteCollection(ctx, collectionID); err != nil {
			return false, fmt.Errorf("delete collection %d: %w", collectionID, err)
		}
		return true, nil
	}
	if err != nil {
		return false, fmt.Errorf("fetch collection %d: %w", collectionID, err)
	}
	parts := NormalizeTMDBMovieCollection(raw, collectionID)
	if err := s.repo.ReplaceCollection(ctx, collectionID, parts); err != nil {
		return false, fmt.Errorf("replace collection %d: %w", collectionID, err)
	}
	return false, nil
}

func (s *Service) GetMovieCollection(
	ctx context.Context,
	movieID int,
) ([]MovieCollection, error) {
	collectionID, err := s.repo.GetCollectionIDByMovieID(ctx, movieID)
	if err != nil {
		return nil, err
	}

	if collectionID != 0 {
		return s.repo.GetCollectionByCollectionID(ctx, collectionID)
	}

	rawMovie, err := s.client.TMDBRequest(
		ctx,
		"GET",
		detailEndpoint(movieID),
		nil,
	)
	if err != nil {
		return nil, err
	}

	belongsTo, ok := rawMovie["belongs_to_collection"].(map[string]interface{})
	if !ok || belongsTo == nil {
		return nil, nil
	}

	collectionID = int(belongsTo["id"].(float64))

	rawCollection, err := s.client.TMDBRequest(
		ctx,
		"GET",
		fmt.Sprintf("/collection/%d?language=en-US", collectionID),
		nil,
	)
	if err != nil {
		return nil, err
	}

	collection := NormalizeTMDBMovieCollection(rawCollection, collectionID)

	if err := s.repo.InsertMovieCollectionBatch(ctx, collection); err != nil {
		log.Printf("best-effort InsertMovieCollectionBatch failed for collection %d: %v", collectionID, err)
	}

	return collection, nil
}

func (s *Service) GetTrendingMovies(ctx context.Context) (interface{}, error) {
	endpoint := "/trending/movie/week?language=en-US"
	trending, err := s.client.TMDBRequest(ctx, "GET", endpoint, nil)
	if err != nil {
		return nil, err
	}

	return trending, nil
}

func (s *Service) GetUpcomingMovies(ctx context.Context) (interface{}, error) {
	endpoint := "/movie/upcoming?language=en-US&page=1"
	upcoming, err := s.client.TMDBRequest(ctx, "GET", endpoint, nil)
	if err != nil {
		return nil, err
	}

	return upcoming, nil
}

func (s *Service) GetPopularMovies(ctx context.Context) (interface{}, error) {
	endpoint := "/movie/popular?language=en-US&page=1"
	upcoming, err := s.client.TMDBRequest(ctx, "GET", endpoint, nil)
	if err != nil {
		return nil, err
	}

	return upcoming, nil
}

func (s *Service) GetTopRatedMovies(ctx context.Context) (interface{}, error) {
	endpoint := toprated.MoviePath(1)
	upcoming, err := s.client.TMDBRequest(ctx, "GET", endpoint, nil)
	if err != nil {
		return nil, err
	}

	return upcoming, nil
}

// GetMovieList returns one page of a browse list, without its anime when
// withAnime is false. That page can then hold fewer than 20.
func (s *Service) GetMovieList(ctx context.Context, listType string, page int, withAnime bool) (interface{}, error) {
	endpoint, err := listEndpoint(listType, page)
	if err != nil {
		return nil, err
	}

	resp, err := s.client.TMDBRequest(ctx, "GET", endpoint, nil)
	if err != nil || withAnime {
		return resp, err
	}
	return anime.Drop(resp), nil
}

// tmdbMaxPage is TMDB's hard upper bound on the page parameter.
const tmdbMaxPage = 500

// listEndpoint builds the TMDB list path for a browse page. Out-of-range
// pages clamp rather than error: the client dedupes by id, and a clamped
// page is more useful than a 400 mid-scroll.
func listEndpoint(listType string, page int) (string, error) {
	if page < 1 {
		page = 1
	}
	if page > tmdbMaxPage {
		page = tmdbMaxPage
	}

	var base string
	switch listType {
	case "trending":
		base = "/trending/movie/week"
	case "upcoming":
		base = "/movie/upcoming"
	case "popular":
		base = "/movie/popular"
	case "top_rated":
		// Top rated follows the shared rule, not TMDB's own list, where a
		// 9.0 with 40 votes outranks The Godfather.
		return toprated.MoviePath(page), nil
	default:
		return "", ErrInvalidListType
	}

	return fmt.Sprintf("%s?language=en-US&page=%d", base, page), nil
}
