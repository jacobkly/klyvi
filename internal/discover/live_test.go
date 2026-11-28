package discover

import (
	"context"
	"os"
	"path/filepath"
	"slices"
	"testing"
	"time"

	"github.com/joho/godotenv"

	"klyvi-api/config"
	"klyvi-api/internal/anime"
	"klyvi-api/internal/platform/tmdb"
)

// liveService reads real TMDB, the only way to know TMDB takes each sort and
// date field as discover sends them.
func liveService(t *testing.T) *Service {
	t.Helper()
	if testing.Short() {
		t.Skip("skipping TMDB integration test in short mode")
	}
	dir, _ := os.Getwd()
	for {
		if _, err := os.Stat(filepath.Join(dir, ".env.dev")); err == nil {
			break
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			t.Skip(".env.dev not found")
		}
		dir = parent
	}
	if err := godotenv.Load(filepath.Join(dir, ".env.dev")); err != nil {
		t.Skipf("could not load .env.dev: %v", err)
	}
	return NewService(tmdb.NewClient(config.NewTMDB().APIKey))
}

type liveResult struct {
	id       int
	title    string
	date     string
	rating   float64
	votes    int
	genres   []int
	language string
}

func liveResults(t *testing.T, resp map[string]any) []liveResult {
	t.Helper()
	raw, _ := resp["results"].([]any)
	out := make([]liveResult, 0, len(raw))
	for _, r := range raw {
		m := r.(map[string]any)
		res := liveResult{language: str(m["original_language"])}
		res.id = int(num(m["id"]))
		res.title = str(m["title"]) + str(m["name"])
		res.date = str(m["release_date"]) + str(m["first_air_date"])
		res.rating = num(m["vote_average"])
		res.votes = int(num(m["vote_count"]))
		gs, _ := m["genre_ids"].([]any)
		for _, g := range gs {
			res.genres = append(res.genres, int(num(g)))
		}
		out = append(out, res)
	}
	return out
}

func str(v any) string  { s, _ := v.(string); return s }
func num(v any) float64 { f, _ := v.(float64); return f }

func TestLive_EverySortServesTitles(t *testing.T) {
	svc := liveService(t)
	today := time.Now().UTC().Format(time.DateOnly)

	for _, kind := range []Kind{Movie, TV} {
		genre := 35 // comedy, the same id for both
		for _, sort := range sorts {
			t.Run(kind.name+"/"+string(sort), func(t *testing.T) {
				ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
				defer cancel()
				resp, err := svc.Discover(ctx, kind, Query{
					Genres: []int{genre}, YearFrom: 1990, YearTo: 2029, Sort: sort, Page: 1,
				})
				if err != nil {
					t.Fatalf("Discover: %v", err)
				}
				rs := liveResults(t, resp)
				if len(rs) < 10 {
					t.Fatalf("%d results, want a full page", len(rs))
				}
				for i, r := range rs {
					if !slices.Contains(r.genres, genre) {
						t.Errorf("%q has genres %v, want comedy", r.title, r.genres)
					}
					if r.date != "" && (r.date < "1990-01-01" || r.date > "2029-12-31") {
						t.Errorf("%q dates from %s, outside the range", r.title, r.date)
					}
					if anime.Is(r.genres, r.language) {
						t.Errorf("%q is anime, which anime=false leaves out", r.title)
					}
					if sort != SortPopular {
						if r.date > today {
							t.Errorf("%q is out %s, after today", r.title, r.date)
						}
						floor := kind.floor
						if sort == SortRating {
							floor = kind.wideRatingFloor
						}
						if r.votes < floor {
							t.Errorf("%q has %d votes, under the floor of %d", r.title, r.votes, floor)
						}
					}
					if i == 0 {
						continue
					}
					prev := rs[i-1]
					switch sort {
					case SortRating:
						// TMDB sorts on a fresher score than it returns, so
						// neighbours can sit a tenth out of order.
						if r.rating > prev.rating+0.15 {
							t.Errorf("%q (%.1f) after %q (%.1f)", r.title, r.rating, prev.title, prev.rating)
						}
					case SortVotes:
						if r.votes > prev.votes {
							t.Errorf("%q (%d) after %q (%d)", r.title, r.votes, prev.title, prev.votes)
						}
					case SortNewest:
						if r.date > prev.date {
							t.Errorf("%q (%s) after %q (%s)", r.title, r.date, prev.title, prev.date)
						}
					case SortOldest:
						if r.date < prev.date {
							t.Errorf("%q (%s) after %q (%s)", r.title, r.date, prev.title, prev.date)
						}
					}
				}
				first := rs[0]
				t.Logf("%d results, first %q (%s, %.1f from %d votes)", len(rs), first.title, first.date, first.rating, first.votes)
			})
		}
	}
}

// Two genres narrow the page to titles with both.
func TestLive_EveryGenreMustMatch(t *testing.T) {
	svc := liveService(t)
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	resp, err := svc.Discover(ctx, Movie, Query{Genres: []int{10749, 35}, WithAnime: true})
	if err != nil {
		t.Fatalf("Discover: %v", err)
	}
	rs := liveResults(t, resp)
	if len(rs) == 0 {
		t.Fatal("no romantic comedies")
	}
	for _, r := range rs {
		if !slices.Contains(r.genres, 10749) || !slices.Contains(r.genres, 35) {
			t.Errorf("%q has genres %v, want romance and comedy", r.title, r.genres)
		}
	}
}

// A broad rating list keeps the higher floor, and a narrow one widens to fill.
func TestLive_RatingFloorWidensForANarrowFilter(t *testing.T) {
	svc := liveService(t)
	cases := []struct {
		name    string
		q       Query
		atLeast int // the floor every title clears
	}{
		{"comedy since 1990", Query{Genres: []int{35}, YearFrom: 1990}, Movie.ratingFloor},
		{"westerns of the 1970s", Query{Genres: []int{37}, YearFrom: 1970, YearTo: 1979}, Movie.wideRatingFloor},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
			defer cancel()
			tc.q.Sort, tc.q.WithAnime = SortRating, true
			resp, err := svc.Discover(ctx, Movie, tc.q)
			if err != nil {
				t.Fatalf("Discover: %v", err)
			}
			rs := liveResults(t, resp)
			if len(rs) < 10 {
				t.Fatalf("%d results, want a full page", len(rs))
			}
			least := rs[0].votes
			for _, r := range rs {
				least = min(least, r.votes)
			}
			if least < tc.atLeast {
				t.Errorf("a title has %d votes, under %d", least, tc.atLeast)
			}
			if tc.atLeast == Movie.wideRatingFloor && least >= Movie.ratingFloor {
				t.Errorf("every title has %d votes or more, so the list did not widen", Movie.ratingFloor)
			}
			t.Logf("%d of %.0f, least votes %d, first %q", len(rs), num(resp["total_results"]), least, rs[0].title)
		})
	}
}
