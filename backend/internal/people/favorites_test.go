package people_test

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"klyvi-api/internal/people"
	"klyvi-api/internal/platform/http/middleware"
	"klyvi-api/internal/platform/tmdb"
)

type fakeFavorites struct {
	rows    []people.Favorite
	addErr  error
	added   []int
	removed []int
}

func (f *fakeFavorites) ListFavorites(context.Context, uuid.UUID) ([]people.Favorite, error) {
	return f.rows, nil
}
func (f *fakeFavorites) AddFavorite(_ context.Context, _ uuid.UUID, id, _ int) error {
	if f.addErr == nil {
		f.added = append(f.added, id)
	}
	return f.addErr
}
func (f *fakeFavorites) RemoveFavorite(_ context.Context, _ uuid.UUID, id int) error {
	f.removed = append(f.removed, id)
	return nil
}

type fakeFeed struct{ dropped int }

func (f *fakeFeed) Invalidate(uuid.UUID) { f.dropped++ }

func TestFavorites_AddKeepsThePersonAndDropsTheFeed(t *testing.T) {
	store, favs, feed := &fakeStore{}, &fakeFavorites{}, &fakeFeed{}
	svc := people.NewFavorites(people.NewService(&fakeTMDB{payload: nolan(nil)}, store), favs).WithFeedInvalidator(feed)

	if err := svc.Add(context.Background(), uuid.New(), 525); err != nil {
		t.Fatal(err)
	}
	// No title names them, and they are stored anyway, so the list has a name.
	if len(store.puts) != 1 || len(favs.added) != 1 || feed.dropped != 1 {
		t.Errorf("stored %d, added %d, feeds dropped %d, want one each", len(store.puts), len(favs.added), feed.dropped)
	}
	if err := svc.Remove(context.Background(), uuid.New(), 525); err != nil || len(favs.removed) != 1 || feed.dropped != 2 {
		t.Errorf("remove: %v, removed %d, feeds dropped %d", err, len(favs.removed), feed.dropped)
	}
}

func TestFavorites_ListNamesAFewLeftovers(t *testing.T) {
	rows := []people.Favorite{{ID: 1, Name: "Stored"}}
	for i := range 8 {
		rows = append(rows, people.Favorite{ID: 10 + i})
	}
	api := &fakeTMDB{payload: nolan(nil)}
	got, err := people.NewFavorites(people.NewService(api, &fakeStore{}), &fakeFavorites{rows: rows}).
		List(context.Background(), uuid.New())
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 6 || len(api.endpoints) != 5 || got[1].Name != "Christopher Nolan" {
		t.Errorf("%d people after %d fetches, want 6 after 5: %+v", len(got), len(api.endpoints), got)
	}

	none, err := people.NewFavorites(people.NewService(api, &fakeStore{}), &fakeFavorites{}).
		List(context.Background(), uuid.New())
	if err != nil || none == nil || len(none) != 0 {
		t.Errorf("no favorites: %v %v, want an empty list", none, err)
	}
}

func TestFavoritesHandler(t *testing.T) {
	cases := []struct {
		name, method, id string
		tmdbErr, addErr  error
		signedOut        bool
		status           int
	}{
		{name: "add", method: http.MethodPut, id: "525", status: 204},
		{name: "remove", method: http.MethodDelete, id: "525", status: 204},
		{name: "bad id", method: http.MethodPut, id: "x", status: 400},
		{name: "remove a bad id", method: http.MethodDelete, id: "-1", status: 400},
		{name: "unknown person", method: http.MethodPut, id: "9", tmdbErr: &tmdb.StatusError{Status: 404}, status: 404},
		{name: "full", method: http.MethodPut, id: "525", addErr: people.ErrFull, status: 409},
		{name: "failure", method: http.MethodPut, id: "525", addErr: errors.New("secret"), status: 500},
		{name: "signed out", method: http.MethodPut, id: "525", signedOut: true, status: 401},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			api := people.NewFavoritesAPI(people.NewFavorites(
				people.NewService(&fakeTMDB{payload: nolan(nil), err: tc.tmdbErr}, &fakeStore{}),
				&fakeFavorites{addErr: tc.addErr}))
			r := chi.NewRouter()
			r.Put("/{id}", api.Add)
			r.Delete("/{id}", api.Remove)
			req := httptest.NewRequest(tc.method, "/"+tc.id, nil)
			if !tc.signedOut {
				req = req.WithContext(middleware.WithUserUUID(req.Context(), uuid.New()))
			}
			rec := httptest.NewRecorder()
			r.ServeHTTP(rec, req)
			if rec.Code != tc.status {
				t.Errorf("status %d, want %d", rec.Code, tc.status)
			}
		})
	}
}

func TestRepository_Favorites(t *testing.T) {
	dbh := setupDB(t)
	repo := people.NewRepository(dbh)
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	user := uuid.New()
	if _, err := dbh.ExecContext(ctx, `insert into users (id, username) values ($1, $2)`,
		user, "fav-"+user.String()[:8]); err != nil {
		t.Fatalf("insert user: %v", err)
	}
	t.Cleanup(func() { _, _ = dbh.Exec(`delete from users where id = $1`, user) })

	if err := repo.Put(ctx, people.Profile{ID: testPerson, Name: "Stored", KnownFor: ptr("Acting")}); err != nil {
		t.Fatal(err)
	}
	// Named only by a film's credits, as after a prune.
	if _, err := dbh.ExecContext(ctx, `insert into movies (movie_id, title, credits) values ($1, 'A film', $2::jsonb)`,
		testMovie, fmt.Sprintf(`{"cast":[{"id":%d,"name":"Credited","profile_path":"/c.jpg"}]}`, otherPerson)); err != nil {
		t.Fatal(err)
	}

	for _, id := range []int{testPerson, otherPerson, testPerson} {
		if err := repo.AddFavorite(ctx, user, id, 2); err != nil {
			t.Fatalf("add %d: %v", id, err)
		}
	}
	if err := repo.AddFavorite(ctx, user, 990_045_003, 2); !errors.Is(err, people.ErrFull) {
		t.Errorf("a third with a limit of two: %v, want ErrFull", err)
	}

	got, err := repo.ListFavorites(ctx, user)
	if err != nil || len(got) != 2 {
		t.Fatalf("list %+v %v, want 2", got, err)
	}
	if got[0].Name != "Credited" || got[0].ProfilePath == nil || got[0].KnownFor != nil ||
		got[1].Name != "Stored" || *got[1].KnownFor != "Acting" {
		t.Errorf("list %+v, want the newest first, each with a name", got)
	}

	if err := repo.RemoveFavorite(ctx, user, testPerson); err != nil {
		t.Fatal(err)
	}
	if got, _ := repo.ListFavorites(ctx, user); len(got) != 1 {
		t.Errorf("after removing one: %+v", got)
	}
}
