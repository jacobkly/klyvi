package tracking_test

import (
	"context"
	"slices"
	"testing"
	"time"

	"klyvi-api/internal/tracking"
)

func TestTracking_Watched(t *testing.T) {
	env := setupTracking(t)
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	add := func(tmdbID int, mediaType string, season *int, status string) {
		t.Helper()
		if _, err := env.service.Add(ctx, env.userID, tracking.AddRequest{
			TMDBID: tmdbID, MediaType: mediaType, SeasonNumber: season, Status: &status,
		}); err != nil {
			t.Fatalf("Add %d: %v", tmdbID, err)
		}
	}
	season := func(n int) *int { return &n }

	// Fight Club only planned, and four of Breaking Bad's five seasons done.
	add(550, tracking.MediaTypeMovie, nil, tracking.StatusPlanning)
	for n := 1; n <= 4; n++ {
		add(1396, tracking.MediaTypeSeason, season(n), tracking.StatusCompleted)
	}
	got, err := env.service.Watched(ctx, env.userID)
	if err != nil {
		t.Fatalf("Watched: %v", err)
	}
	if len(got.Movies) != 0 || len(got.TV) != 0 {
		t.Fatalf("watched = %+v, want nothing yet", got)
	}

	// The Godfather seen, and the last season under way a second time.
	add(238, tracking.MediaTypeMovie, nil, tracking.StatusCompleted) // The Godfather
	add(1396, tracking.MediaTypeSeason, season(5), tracking.StatusRewatching)
	got, err = env.service.Watched(ctx, env.userID)
	if err != nil {
		t.Fatalf("Watched: %v", err)
	}
	if !slices.Contains(got.Movies, 238) || slices.Contains(got.Movies, 550) {
		t.Errorf("movies = %v, want the completed film and not the planned one", got.Movies)
	}
	if !slices.Equal(got.TV, []int{1396}) {
		t.Errorf("tv = %v, want Breaking Bad once every season is seen", got.TV)
	}
}
