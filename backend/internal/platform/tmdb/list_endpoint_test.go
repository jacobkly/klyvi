package tmdb

import "testing"

func TestIsListEndpoint(t *testing.T) {
	cases := []struct {
		endpoint string
		want     bool
	}{
		{"/trending/movie/week?language=en-US&page=1", true},
		{"/movie/popular?language=en-US&page=2", true},
		{"/tv/on_the_air?page=1", true},
		{"/discover/movie?include_adult=false&page=1&sort_by=popularity.desc", true},
		{"/discover/tv?page=3&sort_by=vote_average.desc", true},
		{"/movie/550?append_to_response=keywords", false},
		{"/tv/1399/season/1", false},
	}
	for _, tc := range cases {
		if got := isListEndpoint(tc.endpoint); got != tc.want {
			t.Errorf("isListEndpoint(%q) = %v, want %v", tc.endpoint, got, tc.want)
		}
	}
}
