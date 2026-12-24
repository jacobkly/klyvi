package main

import (
	"cmp"
	"context"
	"slices"

	"klyvi-api/internal/similar"
)

// similarCatalog draws the similar shelves' candidates from the in-memory
// catalog. In SQL that draw ships up to 500 rows for every title page nobody
// opened lately, about 90 KB a film, and crawlers open thousands of those. It
// applies the same rules in the same order as the SQL. The source title, the
// titles from TMDB's list, and everything until the first catalog load still
// come from the database.
type similarCatalog struct {
	similar.Catalog // the database

	mem  *cachedCatalog
	list func(*catalogSnapshot) []*cacheEntry
}

func newSimilarMovieCatalog(sql similar.Catalog, mem *cachedCatalog) *similarCatalog {
	return &similarCatalog{sql, mem, func(s *catalogSnapshot) []*cacheEntry { return s.films }}
}

func newSimilarTVCatalog(sql similar.Catalog, mem *cachedCatalog) *similarCatalog {
	return &similarCatalog{sql, mem, func(s *catalogSnapshot) []*cacheEntry { return s.series }}
}

// Candidates returns up to limit titles with at least minVotes votes that
// share a keyword with src, most shared keywords first, then most voted, then
// the lower TMDB id.
func (c *similarCatalog) Candidates(ctx context.Context, src *similar.Source, minVotes, limit int) ([]similar.Candidate, error) {
	s := c.mem.snap.Load()
	if s == nil {
		return c.Catalog.Candidates(ctx, src, minVotes, limit)
	}

	want := make(map[int]bool, len(src.KeywordIDs))
	for _, id := range src.KeywordIDs {
		want[id] = true
	}
	type match struct {
		entry  *cacheEntry
		shared int
	}
	var matches []match
	for _, e := range c.list(s) {
		if e.votes < minVotes {
			break // sorted most voted first
		}
		if e.cand.TMDBID == src.TMDBID {
			continue
		}
		shared := 0
		for _, id := range e.keywords {
			if want[id] {
				shared++
			}
		}
		if shared > 0 {
			matches = append(matches, match{e, shared})
		}
	}
	slices.SortFunc(matches, func(a, b match) int {
		return cmp.Or(
			cmp.Compare(b.shared, a.shared),
			cmp.Compare(b.entry.votes, a.entry.votes),
			cmp.Compare(a.entry.cand.TMDBID, b.entry.cand.TMDBID),
		)
	})

	out := make([]similar.Candidate, min(limit, len(matches)))
	for i := range out {
		out[i] = shelfCandidate(matches[i].entry)
	}
	return out, nil
}

// ByTMDBIDs returns the titles among tmdbIDs with at least minVotes votes,
// and asks the database only for the ones memory does not hold.
func (c *similarCatalog) ByTMDBIDs(ctx context.Context, tmdbIDs []int, minVotes int) ([]similar.Candidate, error) {
	s := c.mem.snap.Load()
	if s == nil {
		return c.Catalog.ByTMDBIDs(ctx, tmdbIDs, minVotes)
	}
	missing := make(map[int]bool, len(tmdbIDs))
	for _, id := range tmdbIDs {
		missing[id] = true
	}
	out := make([]similar.Candidate, 0, len(tmdbIDs))
	for _, e := range c.list(s) {
		if !missing[e.cand.TMDBID] {
			continue
		}
		delete(missing, e.cand.TMDBID)
		if e.votes >= minVotes {
			out = append(out, shelfCandidate(e))
		}
	}
	if len(missing) == 0 {
		return out, nil
	}
	ask := make([]int, 0, len(missing))
	for id := range missing {
		ask = append(ask, id)
	}
	slices.Sort(ask)
	rest, err := c.Catalog.ByTMDBIDs(ctx, ask, minVotes)
	if err != nil {
		return nil, err
	}
	return append(out, rest...), nil
}

// shelfCandidate shares the entry's slices, which nothing writes to.
func shelfCandidate(e *cacheEntry) similar.Candidate {
	return similar.Candidate{
		TMDBID:       e.cand.TMDBID,
		MediaID:      e.cand.MediaID,
		Title:        e.cand.Title,
		PosterPath:   e.cand.PosterPath,
		Year:         e.cand.ReleaseYear,
		GenreIDs:     e.genres,
		KeywordIDs:   e.keywords,
		CollectionID: e.collectionID,
	}
}
