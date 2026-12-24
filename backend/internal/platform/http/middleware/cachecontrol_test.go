package middleware_test

import (
	"net/http"
	"net/http/httptest"
	"slices"
	"testing"

	"klyvi-api/internal/platform/http/middleware"
)

func TestCacheControl_SetsHeaderOnSuccess(t *testing.T) {
	h := middleware.CacheControl(3600, 86400)(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	}))

	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/", nil))

	if got, want := rec.Header().Get("Cache-Control"), "public, max-age=3600, stale-while-revalidate=86400"; got != want {
		t.Errorf("Cache-Control = %q, want %q", got, want)
	}
}

func TestCacheControl_OmitsSWRWhenZero(t *testing.T) {
	h := middleware.CacheControl(600, 0)(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))

	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/", nil))

	if got := rec.Header().Get("Cache-Control"); got != "public, max-age=600" {
		t.Errorf("Cache-Control = %q, want %q", got, "public, max-age=600")
	}
}

// A transient upstream failure must not be cached at the browser or CDN.
func TestCacheControl_SkipsNonSuccessResponses(t *testing.T) {
	h := middleware.CacheControl(3600, 86400)(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusInternalServerError)
	}))

	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/", nil))

	if got := rec.Header().Get("Cache-Control"); got != "" {
		t.Errorf("error response should carry no Cache-Control, got %q", got)
	}
}

// A CDN hands one stored copy to every visitor, and Cloudflare ignores Vary on
// Origin. A copy naming one site would fail in the browser for any other, and
// one fetched with no Origin would fail for all of them. So a cacheable
// response allows any site, and an error, which is never stored, does not.
func TestCacheControl_OneCopyServesEveryOrigin(t *testing.T) {
	for _, tc := range []struct {
		name       string
		status     int
		wantOrigin string
		wantVary   []string
	}{
		{"success", http.StatusOK, "*", []string{"Accept-Encoding"}},
		{"error", http.StatusBadGateway, "https://klyvi.net", []string{"Origin", "Accept-Encoding"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := middleware.CacheControl(3600, 0)(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				w.WriteHeader(tc.status)
			}))
			rec := httptest.NewRecorder()
			rec.Header().Set("Access-Control-Allow-Origin", "https://klyvi.net") // as the CORS handler leaves it
			rec.Header()["Vary"] = []string{"Origin", "Accept-Encoding"}
			h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/", nil))

			if got := rec.Header().Get("Access-Control-Allow-Origin"); got != tc.wantOrigin {
				t.Errorf("Access-Control-Allow-Origin = %q, want %q", got, tc.wantOrigin)
			}
			if got := rec.Header().Values("Vary"); !slices.Equal(got, tc.wantVary) {
				t.Errorf("Vary = %v, want %v", got, tc.wantVary)
			}
		})
	}
}

// A handler that knows its answer is incomplete shortens the window itself.
func TestCacheControl_KeepsTheHandlersOwnValue(t *testing.T) {
	h := middleware.CacheControl(3600, 86400)(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Cache-Control", "public, max-age=60")
		w.WriteHeader(http.StatusOK)
	}))

	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/", nil))

	if got := rec.Header().Get("Cache-Control"); got != "public, max-age=60" {
		t.Errorf("Cache-Control = %q, want the handler's own", got)
	}
}
