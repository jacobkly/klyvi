package rankings

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestList_Page(t *testing.T) {
	api := NewAPI(NewService(&deepTMDB{pages: 3}, nil))
	tests := []struct {
		query string
		want  int
	}{
		{"", http.StatusOK},
		{"?page=1", http.StatusOK},
		{"?page=10", http.StatusOK},
		{"?page=0", http.StatusBadRequest},
		{"?page=11", http.StatusBadRequest},
		{"?page=two", http.StatusBadRequest},
		{"?anime=false", http.StatusOK},
		{"?page=2&anime=true", http.StatusOK},
		{"?anime=some", http.StatusBadRequest},
	}
	for _, tt := range tests {
		t.Run(tt.query, func(t *testing.T) {
			rec := httptest.NewRecorder()
			api.Movies(rec, httptest.NewRequest(http.MethodGet, "/v1/rankings/movies"+tt.query, nil))
			if rec.Code != tt.want {
				t.Errorf("status = %d, want %d: %s", rec.Code, tt.want, rec.Body)
			}
		})
	}
}
