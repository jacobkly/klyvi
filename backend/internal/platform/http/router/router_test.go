package router_test

import (
	"compress/gzip"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"

	"github.com/google/uuid"

	"klyvi-api/internal/errlog"
	"klyvi-api/internal/onboarding"
	"klyvi-api/internal/platform/http/middleware"
	"klyvi-api/internal/platform/http/router"
	"klyvi-api/internal/similar"
	"klyvi-api/internal/users"
)

type emptyPool struct{}

func (emptyPool) ListActiveWithCatalog(context.Context, int) ([]onboarding.PoolRow, error) {
	return nil, nil
}

// The onboarding pool is the same curated deck for every visitor, so browsers
// and the CDN may keep it like the rest of the public catalog.
func TestOnboardingPoolIsCacheable(t *testing.T) {
	r := router.New(router.Services{
		Users:      users.NewService(nil),
		Onboarding: onboarding.NewService(emptyPool{}, nil),
		AuthMW:     func(next http.Handler) http.Handler { return next },
	})

	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/v1/onboarding/pool", nil))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	if got, want := rec.Header().Get("Cache-Control"), "public, max-age=3600, stale-while-revalidate=86400"; got != want {
		t.Errorf("Cache-Control = %q, want %q", got, want)
	}
}

// JSON goes out gzipped to a client that accepts it, and plain to one that
// does not. Detail payloads are mostly repetitive JSON keys, so this is a
// large cut in bytes on the wire.
func TestJSONIsGzippedWhenAccepted(t *testing.T) {
	r := router.New(router.Services{
		Users:      users.NewService(nil),
		Onboarding: onboarding.NewService(emptyPool{}, nil),
		AuthMW:     func(next http.Handler) http.Handler { return next },
	})

	tests := []struct {
		name           string
		acceptEncoding string
		wantEncoding   string
	}{
		{"gzip accepted", "gzip, deflate, br", "gzip"},
		{"no encoding accepted", "", ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/v1/onboarding/pool", nil)
			if tt.acceptEncoding != "" {
				req.Header.Set("Accept-Encoding", tt.acceptEncoding)
			}
			rec := httptest.NewRecorder()
			r.ServeHTTP(rec, req)

			if rec.Code != http.StatusOK {
				t.Fatalf("status = %d, want 200", rec.Code)
			}
			if got := rec.Header().Get("Content-Encoding"); got != tt.wantEncoding {
				t.Fatalf("Content-Encoding = %q, want %q", got, tt.wantEncoding)
			}

			var body io.Reader = rec.Body
			if tt.wantEncoding == "gzip" {
				zr, err := gzip.NewReader(rec.Body)
				if err != nil {
					t.Fatalf("gzip reader: %v", err)
				}
				body = zr
			}
			var envelope struct {
				Data json.RawMessage `json:"data"`
			}
			if err := json.NewDecoder(body).Decode(&envelope); err != nil {
				t.Fatalf("decode body: %v", err)
			}
			if envelope.Data == nil {
				t.Error("response has no data field")
			}
		})
	}
}

// noCatalog has nothing cached, so a similar shelf comes from TMDB's list.
type noCatalog struct{}

func (noCatalog) Source(context.Context, int) (*similar.Source, error) { return nil, nil }

func (noCatalog) Candidates(context.Context, *similar.Source, int, int) ([]similar.Candidate, error) {
	return nil, nil
}

func (noCatalog) Resolve(context.Context, []int) (map[int]similar.Resolved, error) { return nil, nil }

func (noCatalog) ByTMDBIDs(context.Context, []int, int) ([]similar.Candidate, error) { return nil, nil }

type oneTitleTMDB struct{}

func (oneTitleTMDB) TMDBRequest(context.Context, string, string, interface{}) (map[string]interface{}, error) {
	return map[string]interface{}{"results": []interface{}{
		map[string]interface{}{"id": float64(5), "title": "A Film"},
	}}, nil
}

// Similar shelves are public catalog: mounted under /movies and /tv and
// cached like the rest of it.
func TestSimilarIsPublicAndCacheable(t *testing.T) {
	ensure := func(context.Context, int) error { return nil }
	r := router.New(router.Services{
		Users:         users.NewService(nil),
		SimilarMovies: similar.NewMovieService(noCatalog{}, ensure, oneTitleTMDB{}, nil, similar.Config{}),
		SimilarTV:     similar.NewTVService(noCatalog{}, ensure, oneTitleTMDB{}, nil, similar.Config{}),
		AuthMW: func(http.Handler) http.Handler {
			return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusUnauthorized) })
		},
	})

	for _, path := range []string{"/v1/movies/1/similar", "/v1/tv/1/similar?limit=3"} {
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))

		if rec.Code != http.StatusOK {
			t.Fatalf("%s: status = %d, want 200 (body %s)", path, rec.Code, rec.Body)
		}
		if got, want := rec.Header().Get("Cache-Control"), "public, max-age=3600, stale-while-revalidate=86400"; got != want {
			t.Errorf("%s: Cache-Control = %q, want %q", path, got, want)
		}
	}
}

// Notices and favorites are personal, so their routes sit behind the auth
// middleware.
func TestPersonalRoutesRequireAuth(t *testing.T) {
	r := router.New(router.Services{
		Users: users.NewService(nil),
		AuthMW: func(http.Handler) http.Handler {
			return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusUnauthorized) })
		},
	})

	cases := []struct {
		method, path string
	}{
		{http.MethodGet, "/v1/notifications"},
		{http.MethodPost, "/v1/notifications/read"},
		{http.MethodGet, "/v1/favorites/people"},
		{http.MethodPut, "/v1/favorites/people/525"},
		{http.MethodDelete, "/v1/favorites/people/525"},
	}
	for _, tc := range cases {
		t.Run(tc.path, func(t *testing.T) {
			rec := httptest.NewRecorder()
			r.ServeHTTP(rec, httptest.NewRequest(tc.method, tc.path, nil))
			if rec.Code != http.StatusUnauthorized {
				t.Errorf("status = %d, want 401", rec.Code)
			}
		})
	}
}

// TMDB's own recommendation lists stopped being served when "More like this"
// moved to Klyvi's ranking, so these paths must stay gone.
func TestTMDBRecommendationRoutesAreGone(t *testing.T) {
	r := router.New(router.Services{
		Users:  users.NewService(nil),
		AuthMW: func(next http.Handler) http.Handler { return next },
	})

	for _, path := range []string{
		"/v1/movies/550/recommendations",
		"/v1/tv/1396/recommendations?type=external",
	} {
		t.Run(path, func(t *testing.T) {
			rec := httptest.NewRecorder()
			r.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))
			if rec.Code != http.StatusNotFound {
				t.Errorf("status = %d, want 404", rec.Code)
			}
		})
	}
}

type downDB struct{}

func (downDB) PingContext(context.Context) error { return context.DeadlineExceeded }

// The uptime monitor polls /health/ready on the root router, outside the
// per-IP limiter, and gets 503 when the database is down.
func TestReadinessIsMountedAndUnthrottled(t *testing.T) {
	r := router.New(router.Services{
		Users:          users.NewService(nil),
		Onboarding:     onboarding.NewService(emptyPool{}, nil),
		AuthMW:         func(next http.Handler) http.Handler { return next },
		DB:             downDB{},
		RateLimitRPM:   1,
		RateLimitBurst: 1,
	})
	for i := 0; i < 5; i++ {
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/health/ready", nil))
		if rec.Code != http.StatusServiceUnavailable {
			t.Fatalf("request %d: status %d, want 503", i+1, rec.Code)
		}
	}
}

// Every API response tells the browser not to guess its type, and CORS does
// not offer credentials, since the client sends a Bearer token, not cookies.
// Only the public catalog, which a CDN may store, answers any site. The rest
// name the sites allowed, and a site not on the list gets nothing.
func TestResponsesAreNosniffAndCORSHasNoCredentials(t *testing.T) {
	r := router.New(router.Services{
		Users:      users.NewService(nil),
		Onboarding: onboarding.NewService(emptyPool{}, nil),
		AuthMW: func(http.Handler) http.Handler { // every private route: signed out
			return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusUnauthorized) })
		},
	})

	const ours, other = "http://localhost:3000", "https://example.com"
	for _, tc := range []struct{ path, origin, want string }{
		{"/health", ours, ours},
		{"/health", other, ""},
		{"/v1/no-such-route", ours, ours},
		{"/v1/users/me", ours, ours},
		{"/v1/users/me", other, ""},
		{"/v1/onboarding/pool", ours, "*"},
		{"/v1/onboarding/pool", other, "*"},
		{"/v1/onboarding/pool", "", "*"}, // a server's fetch, stored and then served to browsers
	} {
		req := httptest.NewRequest(http.MethodGet, tc.path, nil)
		if tc.origin != "" {
			req.Header.Set("Origin", tc.origin)
		}
		rec := httptest.NewRecorder()
		r.ServeHTTP(rec, req)

		if got := rec.Header().Get("X-Content-Type-Options"); got != "nosniff" {
			t.Errorf("%s: X-Content-Type-Options = %q, want nosniff", tc.path, got)
		}
		if got := rec.Header().Get("Access-Control-Allow-Origin"); got != tc.want {
			t.Errorf("%s from %q: Access-Control-Allow-Origin = %q, want %q", tc.path, tc.origin, got, tc.want)
		}
		if got := rec.Header().Get("Access-Control-Allow-Credentials"); got != "" {
			t.Errorf("%s: Access-Control-Allow-Credentials = %q, want none", tc.path, got)
		}
	}
}

type keptEvents struct {
	mu     sync.Mutex
	events []errlog.Event
}

func (k *keptEvents) Record(_ context.Context, e errlog.Event) (bool, error) {
	k.mu.Lock()
	defer k.mu.Unlock()
	k.events = append(k.events, e)
	return true, nil
}

// The web client reports errors without signing in, and the route is
// limited hard since anyone can call it.
func TestErrorReportsArePublicAndLimited(t *testing.T) {
	store := &keptEvents{}
	rec := errlog.NewRecorder(store)
	r := router.New(router.Services{
		Users:  users.NewService(nil),
		AuthMW: func(http.Handler) http.Handler { return http.NotFoundHandler() },
		Errors: rec,
	})

	codes := []int{}
	for range 6 {
		rr := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodPost, "/v1/errors",
			strings.NewReader(`{"kind":"TypeError","message":"x is undefined","page":"/home"}`))
		req.RemoteAddr = "203.0.113.9:1234"
		r.ServeHTTP(rr, req)
		codes = append(codes, rr.Code)
	}
	if err := rec.Close(context.Background()); err != nil {
		t.Fatal(err)
	}

	for i, c := range codes[:5] {
		if c != http.StatusAccepted {
			t.Fatalf("report %d: status %d, want 202", i+1, c)
		}
	}
	if codes[5] != http.StatusTooManyRequests {
		t.Errorf("the 6th report in a burst: status %d, want 429", codes[5])
	}
	if len(store.events) != 5 || store.events[0].Route != "/home" {
		t.Errorf("stored %+v", store.events)
	}
}

func TestErrorReportsAreOffWithoutARecorder(t *testing.T) {
	r := router.New(router.Services{
		Users:  users.NewService(nil),
		AuthMW: func(next http.Handler) http.Handler { return next },
	})
	rr := httptest.NewRecorder()
	r.ServeHTTP(rr, httptest.NewRequest(http.MethodPost, "/v1/errors", strings.NewReader(`{"message":"x"}`)))
	if rr.Code == http.StatusAccepted {
		t.Fatal("POST /v1/errors is mounted without a recorder")
	}
}

// The admin routes answer anyone who isn't a listed admin, signed in or not,
// with the plain 404 an unknown route gets, and stay unmounted until admins
// are configured.
func TestAdminRoutesHideFromEveryoneElse(t *testing.T) {
	admin := uuid.MustParse("11111111-1111-1111-1111-111111111111")
	other := uuid.MustParse("22222222-2222-2222-2222-222222222222")
	// Sets the user from a test header, as the optional auth would from a token.
	optional := func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if id, err := uuid.Parse(r.Header.Get("X-Test-User")); err == nil {
				r = r.WithContext(middleware.WithUserUUID(r.Context(), id))
			}
			next.ServeHTTP(w, r)
		})
	}
	services := func(admins []uuid.UUID) router.Services {
		return router.Services{
			Users:          users.NewService(nil),
			AuthMW:         func(next http.Handler) http.Handler { return next },
			OptionalAuthMW: optional,
			Admins:         admins,
			ErrorGroups:    errlog.NewStore(nil),
		}
	}
	unknown := httptest.NewRecorder()
	http.NotFound(unknown, httptest.NewRequest(http.MethodGet, "/v1/nope", nil))

	tests := []struct {
		name   string
		admins []uuid.UUID
		user   string
	}{
		{"signed out", []uuid.UUID{admin}, ""},
		{"another user", []uuid.UUID{admin}, other.String()},
		{"no admins configured", nil, admin.String()},
	}
	for _, tc := range tests {
		r := router.New(services(tc.admins))
		for _, req := range []*http.Request{
			httptest.NewRequest(http.MethodGet, "/v1/admin/errors", nil),
			httptest.NewRequest(http.MethodPatch, "/v1/admin/errors/7", strings.NewReader(`{"resolved":true}`)),
		} {
			req.Header.Set("X-Test-User", tc.user)
			rr := httptest.NewRecorder()
			r.ServeHTTP(rr, req)
			if rr.Code != http.StatusNotFound || rr.Body.String() != unknown.Body.String() {
				t.Errorf("%s: %s %s = %d %q, want the unknown-route 404",
					tc.name, req.Method, req.URL.Path, rr.Code, rr.Body.String())
			}
		}
	}
}
