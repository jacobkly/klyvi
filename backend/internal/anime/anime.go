// Package anime holds the one rule for what Klyvi calls anime, so browse
// lists and top lists can leave it out. TMDB has no anime flag. Animation
// whose original language is Japanese is the usual stand in, and it keeps
// Pixar and Studio Ghibli apart without a hand-kept list.
package anime

import "strconv"

// animationGenre is TMDB's Animation genre id, the same for films and TV.
const animationGenre = 16

// Is reports whether a title with these genre ids and original language is
// anime.
func Is(genreIDs []int, originalLanguage string) bool {
	if originalLanguage != "ja" {
		return false
	}
	for _, g := range genreIDs {
		if g == animationGenre {
			return true
		}
	}
	return false
}

// Result reports whether one raw TMDB list result is anime.
func Result(r map[string]any) bool {
	lang, _ := r["original_language"].(string)
	raw, _ := r["genre_ids"].([]any)
	ids := make([]int, 0, len(raw))
	for _, g := range raw {
		if f, ok := g.(float64); ok {
			ids = append(ids, int(f))
		}
	}
	return Is(ids, lang)
}

// Drop returns a TMDB list response without its anime results. The response
// may be shared with a cache, so it is copied, never changed in place.
func Drop(resp map[string]any) map[string]any {
	raw, ok := resp["results"].([]any)
	if !ok {
		return resp
	}
	kept := make([]any, 0, len(raw))
	for _, r := range raw {
		if m, ok := r.(map[string]any); ok && Result(m) {
			continue
		}
		kept = append(kept, r)
	}
	out := make(map[string]any, len(resp))
	for k, v := range resp {
		out[k] = v
	}
	out["results"] = kept
	return out
}

// Param reads the anime query parameter. Absent means anime is included.
// ok is false when the value is not a boolean.
func Param(v string) (include bool, ok bool) {
	if v == "" {
		return true, true
	}
	b, err := strconv.ParseBool(v)
	if err != nil {
		return false, false
	}
	return b, true
}
