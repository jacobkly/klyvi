package people_test

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"

	"klyvi-api/internal/people"
	"klyvi-api/internal/platform/tmdb"
)

type fakeTMDB struct {
	endpoints []string
	payload   map[string]interface{}
	err       error
}

func (f *fakeTMDB) TMDBRequest(_ context.Context, _, endpoint string, _ interface{}) (map[string]interface{}, error) {
	f.endpoints = append(f.endpoints, endpoint)
	return f.payload, f.err
}

type fakeStore struct {
	row      *people.Profile
	credited *people.Profile
	titles   []people.Title
	total    int
	puts     []people.Profile
	deletes  int
}

func (s *fakeStore) Get(context.Context, int) (*people.Profile, error) { return s.row, nil }
func (s *fakeStore) Put(_ context.Context, p people.Profile) error {
	s.puts = append(s.puts, p)
	return nil
}
func (s *fakeStore) Delete(context.Context, int) error { s.deletes++; return nil }
func (s *fakeStore) Titles(context.Context, int) ([]people.Title, int, error) {
	return s.titles, s.total, nil
}
func (s *fakeStore) FromCredits(context.Context, int) (*people.Profile, error) {
	return s.credited, nil
}

func ptr(s string) *string { return &s }

// nolan is TMDB's person answer, cut down, with fields Klyvi must drop.
func nolan(change func(map[string]interface{})) map[string]interface{} {
	m := map[string]interface{}{
		"id": float64(525), "name": "Christopher Nolan", "adult": false,
		"known_for_department": "Directing", "biography": "A director.",
		"profile_path": "/nolan.jpg", "birthday": "1970-07-30", "deathday": nil, "gender": float64(2),
		"place_of_birth": "London", "imdb_id": "nm0634240",
		"also_known_as": []interface{}{"Chris Nolan", " ", "Christopher Nolan", "Chris Nolan"},
	}
	if change != nil {
		change(m)
	}
	return m
}

func oneTitle() []people.Title {
	return []people.Title{{MediaType: "movie", TMDBID: 27205, Title: "Inception", Roles: []people.Role{{Kind: people.Directing, Name: ptr("Director")}}}}
}

func row(age time.Duration) *people.Profile {
	return &people.Profile{ID: 525, Name: "Stored Nolan", Biography: ptr("Stored."), UpdatedAt: time.Now().Add(-age)}
}

const day = 24 * time.Hour

func TestGet(t *testing.T) {
	down := errors.New("tmdb down")
	credited := &people.Profile{ID: 525, Name: "Credited Nolan", ProfilePath: ptr("/credit.jpg")}
	cases := []struct {
		name     string
		tmdb     fakeTMDB
		store    fakeStore
		wantErr  error // nil means an answer
		wantName string
		wantBio  string
		photo    bool
		titles   int
		partial  bool
		fetches  int
		puts     int
		deletes  int
	}{
		{name: "first view fetches and stores", tmdb: fakeTMDB{payload: nolan(nil)},
			store:    fakeStore{titles: oneTitle(), total: 1},
			wantName: "Christopher Nolan", wantBio: "A director.", photo: true, titles: 1, fetches: 1, puts: 1},
		{name: "no titles is served but not stored", tmdb: fakeTMDB{payload: nolan(nil)},
			wantName: "Christopher Nolan", wantBio: "A director.", photo: true, fetches: 1},
		{name: "no photo", tmdb: fakeTMDB{payload: nolan(func(m map[string]interface{}) { m["profile_path"] = nil })},
			store:    fakeStore{titles: oneTitle(), total: 1},
			wantName: "Christopher Nolan", wantBio: "A director.", titles: 1, fetches: 1, puts: 1},
		{name: "an empty biography is none", tmdb: fakeTMDB{payload: nolan(func(m map[string]interface{}) { m["biography"] = " " })},
			store:    fakeStore{titles: oneTitle(), total: 1},
			wantName: "Christopher Nolan", photo: true, titles: 1, fetches: 1, puts: 1},
		{name: "a stored copy answers alone", tmdb: fakeTMDB{err: down},
			store:    fakeStore{row: row(89 * day), titles: oneTitle(), total: 1},
			wantName: "Stored Nolan", wantBio: "Stored.", titles: 1},
		{name: "an old copy refetches", tmdb: fakeTMDB{payload: nolan(nil)},
			store:    fakeStore{row: row(91 * day), titles: oneTitle(), total: 1},
			wantName: "Christopher Nolan", wantBio: "A director.", photo: true, titles: 1, fetches: 1, puts: 1},
		{name: "TMDB down with an old copy", tmdb: fakeTMDB{err: down},
			store:    fakeStore{row: row(120 * day), credited: credited, titles: oneTitle(), total: 1},
			wantName: "Stored Nolan", wantBio: "Stored.", titles: 1, partial: true, fetches: 1},
		{name: "TMDB down with only credits", tmdb: fakeTMDB{err: down},
			store:    fakeStore{credited: credited, titles: oneTitle(), total: 1},
			wantName: "Credited Nolan", photo: true, titles: 1, partial: true, fetches: 1},
		{name: "TMDB down with nothing", tmdb: fakeTMDB{err: down}, wantErr: down, fetches: 1},
		{name: "unknown id", tmdb: fakeTMDB{err: &tmdb.StatusError{Status: 404}},
			wantErr: people.ErrNotFound, fetches: 1},
		{name: "TMDB dropped a stored person", tmdb: fakeTMDB{err: &tmdb.StatusError{Status: 404}},
			store: fakeStore{row: row(91 * day)}, wantErr: people.ErrNotFound, fetches: 1, deletes: 1},
		{name: "adult", tmdb: fakeTMDB{payload: nolan(func(m map[string]interface{}) { m["adult"] = true })},
			store: fakeStore{titles: oneTitle(), total: 1}, wantErr: people.ErrNotFound, fetches: 1, puts: 1},
		{name: "stored as adult", store: fakeStore{row: &people.Profile{ID: 525, Name: "x", Adult: true, UpdatedAt: time.Now()}},
			wantErr: people.ErrNotFound},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := people.NewService(&tc.tmdb, &tc.store).Get(context.Background(), 525)
			if len(tc.tmdb.endpoints) != tc.fetches || len(tc.store.puts) != tc.puts || tc.store.deletes != tc.deletes {
				t.Errorf("fetched %d stored %d deleted %d, want %d %d %d", len(tc.tmdb.endpoints),
					len(tc.store.puts), tc.store.deletes, tc.fetches, tc.puts, tc.deletes)
			}
			if tc.wantErr != nil {
				if !errors.Is(err, tc.wantErr) {
					t.Fatalf("err %v, want %v", err, tc.wantErr)
				}
				return
			}
			if err != nil {
				t.Fatalf("Get: %v", err)
			}
			bio := ""
			if got.Biography != nil {
				bio = *got.Biography
			}
			if got.Name != tc.wantName || bio != tc.wantBio || (got.ProfilePath != nil) != tc.photo ||
				len(got.Titles) != tc.titles || got.TitleCount != tc.titles || got.Partial != tc.partial {
				t.Errorf("got %+v", got)
			}
			if got.Titles == nil || got.AlsoKnownAs == nil {
				t.Error("titles and other names must be empty lists, not null")
			}
		})
	}
}

func TestGet_PersonalDetails(t *testing.T) {
	get := func(change func(map[string]interface{})) *people.Person {
		t.Helper()
		got, err := people.NewService(&fakeTMDB{payload: nolan(change)}, &fakeStore{}).Get(context.Background(), 525)
		if err != nil {
			t.Fatalf("Get: %v", err)
		}
		return got
	}

	got := get(nil)
	if *got.Birthday != "1970-07-30" || got.Deathday != nil || *got.PlaceOfBirth != "London" || *got.IMDbID != "nm0634240" {
		t.Errorf("details %+v", got)
	}
	if !slices.Equal(got.AlsoKnownAs, []string{"Chris Nolan"}) {
		t.Errorf("other names %q, want the one that isn't blank, repeated or the name", got.AlsoKnownAs)
	}

	odd := get(func(m map[string]interface{}) {
		m["birthday"], m["place_of_birth"], m["imdb_id"] = "1970", "", "nm06/../x"
		names := []interface{}{}
		for i := range 30 {
			names = append(names, strings.Repeat("a", i+1))
		}
		m["also_known_as"] = names
	})
	if odd.Birthday != nil || odd.PlaceOfBirth != nil || odd.IMDbID != nil || len(odd.AlsoKnownAs) != 10 {
		t.Errorf("odd details %+v, want nil fields and ten names", odd)
	}
}

func TestGet_Backdrop(t *testing.T) {
	title := func(media, backdrop, kind, name string) people.Title {
		out := people.Title{MediaType: media, Roles: []people.Role{{Kind: kind, Name: ptr(name)}}}
		if backdrop != "" {
			out.BackdropPath = ptr(backdrop)
		}
		return out
	}
	// Most popular first, as the store returns them.
	cases := []struct {
		name, knownFor string
		titles         []people.Title
		want           string
	}{
		{"the first film they directed", "Directing", []people.Title{
			title("movie", "/acted", people.Acting, "Man in bar"),
			title("tv", "/series", people.Directing, "Director"),
			title("movie", "", people.Directing, "Director"),
			title("movie", "/film", people.Directing, "Director")}, "/film"},
		{"a talk show is not acting", "Acting", []people.Title{
			title("movie", "/talk", people.Acting, "Self - Guest"),
			title("tv", "/series", people.Acting, "Hero")}, "/series"},
		{"anything rather than nothing", "Writing", []people.Title{
			title("tv", "/talk", people.Acting, "Self")}, "/talk"},
		{"other departments are crew", "Sound", []people.Title{
			title("movie", "/acted", people.Acting, "Hero"),
			title("movie", "/scored", people.OtherCrew, "Original Music Composer")}, "/scored"},
		{"none have one", "Acting", []people.Title{title("movie", "", people.Acting, "Hero")}, ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			api := &fakeTMDB{payload: nolan(func(m map[string]interface{}) { m["known_for_department"] = tc.knownFor })}
			got, err := people.NewService(api, &fakeStore{titles: tc.titles, total: len(tc.titles)}).Get(context.Background(), 525)
			if err != nil {
				t.Fatal(err)
			}
			path := ""
			if got.BackdropPath != nil {
				path = *got.BackdropPath
			}
			if path != tc.want {
				t.Errorf("backdrop %q, want %q", path, tc.want)
			}
		})
	}
}

func TestGet_BudgetLimitsFirstViews(t *testing.T) {
	api := &fakeTMDB{payload: nolan(nil)}
	store := &fakeStore{}
	svc := people.NewService(api, store)
	var busy error
	for i := 0; i < 60; i++ {
		if _, err := svc.Get(context.Background(), i+1); err != nil {
			busy = err
		}
	}
	if !errors.Is(busy, people.ErrBusy) || len(api.endpoints) > 45 {
		t.Fatalf("err %v after %d fetches, want ErrBusy near 40", busy, len(api.endpoints))
	}
	// Someone the catalog names still gets a page.
	store.credited = &people.Profile{ID: 525, Name: "Credited Nolan"}
	if got, err := svc.Get(context.Background(), 525); err != nil || !got.Partial {
		t.Errorf("got %+v %v, want the credits answer", got, err)
	}
}

type fakeGetter struct {
	person *people.Person
	err    error
}

func (f fakeGetter) Get(context.Context, int) (*people.Person, error) { return f.person, f.err }

func TestHandler(t *testing.T) {
	ok := &people.Person{ID: 525, Name: "Christopher Nolan", Titles: []people.Title{}}
	partial := &people.Person{ID: 525, Name: "Christopher Nolan", Titles: []people.Title{}, Partial: true}
	cases := []struct {
		name, id string
		getter   fakeGetter
		status   int
		cache    string
	}{
		{"found", "525", fakeGetter{person: ok}, 200, ""},
		{"partial is cached briefly", "525", fakeGetter{person: partial}, 200, "public, max-age=60"},
		{"not a number", "abc", fakeGetter{person: ok}, 400, ""},
		{"zero", "0", fakeGetter{person: ok}, 400, ""},
		{"past the id range", "99999999999", fakeGetter{person: ok}, 400, ""},
		{"unknown", "9", fakeGetter{err: people.ErrNotFound}, 404, ""},
		{"budget spent", "9", fakeGetter{err: people.ErrBusy}, 429, ""},
		{"failure", "9", fakeGetter{err: errors.New("secret detail")}, 500, ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			r := chi.NewRouter()
			r.Get("/people/{id}", people.NewAPI(tc.getter).Get)
			rec := httptest.NewRecorder()
			r.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/people/"+tc.id, nil))
			if rec.Code != tc.status || rec.Header().Get("Cache-Control") != tc.cache {
				t.Errorf("status %d cache %q, want %d %q", rec.Code, rec.Header().Get("Cache-Control"), tc.status, tc.cache)
			}
			if strings.Contains(rec.Body.String(), "secret") {
				t.Error("the error's detail reached the client")
			}
			if tc.status == 200 {
				var body struct{ Data map[string]any }
				if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
					t.Fatal(err)
				}
				for _, k := range []string{"id", "name", "known_for_department", "biography", "profile_path", "backdrop_path",
					"birthday", "deathday", "place_of_birth", "also_known_as", "imdb_id", "title_count", "titles"} {
					if _, ok := body.Data[k]; !ok {
						t.Errorf("no %q in the answer", k)
					}
				}
			}
		})
	}
}
