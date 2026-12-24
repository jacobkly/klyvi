package middleware

import (
	"net/http"
	"slices"
	"strconv"
)

// CacheControl marks successful responses cacheable with the given max-age and
// stale-while-revalidate (seconds; swr omitted when 0). Only 2xx responses get
// the header, so a transient upstream error is never cached at the browser or
// CDN. A handler that sets its own Cache-Control keeps it. Apply it only to public catalog reads — never to per-user routes.
//
// A cacheable response also allows every origin, in place of the one the CORS
// handler named. A CDN gives one stored copy to everyone, and Cloudflare
// ignores Vary on Origin, so a copy naming one site, or none, would fail in
// the browser for the rest. These routes hold nothing private, and anyone can
// already read them without a browser.
func CacheControl(maxAge, swr int) func(http.Handler) http.Handler {
	value := "public, max-age=" + strconv.Itoa(maxAge)
	if swr > 0 {
		value += ", stale-while-revalidate=" + strconv.Itoa(swr)
	}
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			next.ServeHTTP(&cacheControlWriter{ResponseWriter: w, value: value}, r)
		})
	}
}

// cacheControlWriter sets the Cache-Control header just before the status is
// written, and only for 2xx. Setting it here (not up front) keeps error
// responses uncacheable.
type cacheControlWriter struct {
	http.ResponseWriter
	value       string
	wroteHeader bool
}

func (w *cacheControlWriter) WriteHeader(status int) {
	if !w.wroteHeader {
		w.wroteHeader = true
		if status >= 200 && status < 300 {
			h := w.Header()
			if h.Get("Cache-Control") == "" {
				h.Set("Cache-Control", w.value)
			}
			h.Set("Access-Control-Allow-Origin", "*")
			h["Vary"] = slices.DeleteFunc(h["Vary"], func(v string) bool { return v == "Origin" })
		}
	}
	w.ResponseWriter.WriteHeader(status)
}

func (w *cacheControlWriter) Write(b []byte) (int, error) {
	if !w.wroteHeader {
		w.WriteHeader(http.StatusOK) // mirror net/http's implicit 200
	}
	return w.ResponseWriter.Write(b)
}

// Unwrap lets http.ResponseController reach the underlying writer.
func (w *cacheControlWriter) Unwrap() http.ResponseWriter { return w.ResponseWriter }
