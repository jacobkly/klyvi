package anime

import "testing"

func TestIs(t *testing.T) {
	tests := []struct {
		name   string
		genres []int
		lang   string
		want   bool
	}{
		{"Japanese animation", []int{16, 10759}, "ja", true},
		{"Japanese live action", []int{18}, "ja", false},
		{"American animation", []int{16, 10751}, "en", false},
		{"no genres", nil, "ja", false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := Is(tt.genres, tt.lang); got != tt.want {
				t.Errorf("Is(%v, %q) = %v, want %v", tt.genres, tt.lang, got, tt.want)
			}
		})
	}
}

func TestDrop_CopiesWithoutAnime(t *testing.T) {
	spirited := map[string]any{"id": float64(129), "genre_ids": []any{float64(16)}, "original_language": "ja"}
	coco := map[string]any{"id": float64(354912), "genre_ids": []any{float64(16)}, "original_language": "en"}
	resp := map[string]any{"page": float64(1), "results": []any{spirited, coco}}

	got := Drop(resp)

	kept := got["results"].([]any)
	if len(kept) != 1 || kept[0].(map[string]any)["id"] != float64(354912) {
		t.Errorf("results = %v, want Coco alone", kept)
	}
	if got["page"] != float64(1) {
		t.Errorf("page = %v, want the rest of the response kept", got["page"])
	}
	if len(resp["results"].([]any)) != 2 {
		t.Error("Drop changed the response it was given, which a cache may share")
	}
}

func TestParam(t *testing.T) {
	tests := []struct {
		in          string
		include, ok bool
	}{
		{"", true, true},
		{"true", true, true},
		{"false", false, true},
		{"maybe", false, false},
	}
	for _, tt := range tests {
		include, ok := Param(tt.in)
		if include != tt.include || ok != tt.ok {
			t.Errorf("Param(%q) = %v, %v, want %v, %v", tt.in, include, ok, tt.include, tt.ok)
		}
	}
}
