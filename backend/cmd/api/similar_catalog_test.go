package main

import (
	"context"
	"reflect"
	"testing"

	"klyvi-api/internal/similar"
)

// shelfFilm is a cached film whose TMDB id differs from its media id, so a
// mix-up of the two shows.
func shelfFilm(tmdbID, votes int, keywords ...int) cacheEntry {
	e := film(tmdbID+1000, votes, []int{18}, keywords)
	e.cand.TMDBID = tmdbID
	e.cand.Features.KeywordIDs = keywords
	return e
}

func shelfShow(tmdbID, votes int, keywords ...int) cacheEntry {
	e := shelfFilm(tmdbID, votes, keywords...)
	e.cand.MediaType, e.cand.Features.MediaType = "tv", "tv"
	return e
}

// fakeShelfSQL stands in for the SQL shelf catalog and records what reached it.
type fakeShelfSQL struct {
	similar.Catalog
	pools    int
	askedIDs [][]int
	byID     map[int]similar.Candidate
}

func (f *fakeShelfSQL) Candidates(context.Context, *similar.Source, int, int) ([]similar.Candidate, error) {
	f.pools++
	return []similar.Candidate{{TMDBID: 77}}, nil
}

func (f *fakeShelfSQL) ByTMDBIDs(_ context.Context, ids []int, _ int) ([]similar.Candidate, error) {
	f.askedIDs = append(f.askedIDs, ids)
	var out []similar.Candidate
	for _, id := range ids {
		if c, ok := f.byID[id]; ok {
			out = append(out, c)
		}
	}
	return out, nil
}

func tmdbIDs(cands []similar.Candidate) []int {
	out := make([]int, len(cands))
	for i, c := range cands {
		out[i] = c.TMDBID
	}
	return out
}

// The pool is the SQL one: titles of the source's type at or above the vote
// floor that share a keyword, most shared first, then most voted, then the
// lower TMDB id, without the source itself.
func TestSimilarCatalog_Candidates(t *testing.T) {
	mem, _ := loadedCache(t,
		shelfFilm(1, 900, 7, 8, 9), // the source
		shelfFilm(2, 800, 7),
		shelfFilm(3, 100, 7, 8),
		shelfFilm(5, 300, 8, 9),
		shelfFilm(4, 300, 8, 9),
		shelfFilm(6, 999, 99),  // shares nothing
		shelfFilm(7, 24, 7, 8), // under the floor
		shelfFilm(8, 25, 9),    // on it
		shelfShow(9, 999, 7, 8, 9),
	)
	sql := &fakeShelfSQL{}
	src := &similar.Source{TMDBID: 1, KeywordIDs: []int{7, 8, 9}}

	films := newSimilarMovieCatalog(sql, mem)
	got, err := films.Candidates(context.Background(), src, 25, 10)
	if err != nil {
		t.Fatal(err)
	}
	if want := []int{4, 5, 3, 2, 8}; !reflect.DeepEqual(tmdbIDs(got), want) {
		t.Errorf("film pool = %v, want %v", tmdbIDs(got), want)
	}
	got, _ = films.Candidates(context.Background(), src, 25, 2)
	if want := []int{4, 5}; !reflect.DeepEqual(tmdbIDs(got), want) {
		t.Errorf("film pool of 2 = %v, want %v", tmdbIDs(got), want)
	}

	got, _ = newSimilarTVCatalog(sql, mem).Candidates(context.Background(), src, 25, 10)
	if want := []int{9}; !reflect.DeepEqual(tmdbIDs(got), want) {
		t.Errorf("series pool = %v, want %v", tmdbIDs(got), want)
	}

	got, err = films.Candidates(context.Background(), &similar.Source{TMDBID: 1}, 25, 10)
	if err != nil || got == nil || len(got) != 0 {
		t.Errorf("a source with no keywords = %v, %v, want an empty pool", got, err)
	}
	if sql.pools != 0 {
		t.Errorf("pools read from the database = %d, want 0", sql.pools)
	}
}

// A shelf title carries what the card and the ranking read. A series keeps
// TV's own genre ids, the space its source's are in.
func TestSimilarCatalog_CandidateFields(t *testing.T) {
	e := shelfShow(9, 50, 7)
	e.genres = []int{10765}
	e.cand.Features.GenreIDs = []int{878, 14} // the film genres the feed scores in
	e.cand.Title, e.cand.PosterPath, e.cand.ReleaseYear = "Dark", "/d.jpg", 2017
	e.collectionID = 12
	mem, _ := loadedCache(t, e)

	got, err := newSimilarTVCatalog(&fakeShelfSQL{}, mem).
		Candidates(context.Background(), &similar.Source{TMDBID: 1, KeywordIDs: []int{7}}, 25, 10)
	if err != nil {
		t.Fatal(err)
	}
	want := []similar.Candidate{{
		TMDBID: 9, MediaID: 1009, Title: "Dark", PosterPath: "/d.jpg", Year: 2017,
		GenreIDs: []int{10765}, KeywordIDs: []int{7}, CollectionID: 12,
	}}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("candidate = %+v, want %+v", got, want)
	}
}

// Titles asked for by id come from memory, with the same vote floor. Only the
// ids it does not hold reach the database.
func TestSimilarCatalog_ByTMDBIDs(t *testing.T) {
	mem, _ := loadedCache(t, shelfFilm(1, 900, 7), shelfFilm(2, 24, 7), shelfShow(3, 900, 7))
	sql := &fakeShelfSQL{byID: map[int]similar.Candidate{3: {TMDBID: 3, Title: "the film"}}}
	films := newSimilarMovieCatalog(sql, mem)

	got, err := films.ByTMDBIDs(context.Background(), []int{1, 2, 3}, 25)
	if err != nil {
		t.Fatal(err)
	}
	if want := []int{1, 3}; !reflect.DeepEqual(tmdbIDs(got), want) {
		t.Errorf("titles = %v, want %v", tmdbIDs(got), want)
	}
	if want := [][]int{{3}}; !reflect.DeepEqual(sql.askedIDs, want) {
		t.Errorf("database asked for %v, want %v", sql.askedIDs, want)
	}

	sql.askedIDs = nil
	if _, err := films.ByTMDBIDs(context.Background(), []int{1, 2}, 25); err != nil {
		t.Fatal(err)
	}
	if sql.askedIDs != nil {
		t.Errorf("ids memory holds should make no query, asked %v", sql.askedIDs)
	}
}

// Until the first load lands, shelves read the database as before.
func TestSimilarCatalog_FallsBackUntilLoaded(t *testing.T) {
	mem := newCachedCatalog(&fakeSQL{}, (&fakeLoader{}).load)
	sql := &fakeShelfSQL{byID: map[int]similar.Candidate{3: {TMDBID: 3}}}
	films := newSimilarMovieCatalog(sql, mem)

	pool, err := films.Candidates(context.Background(), &similar.Source{TMDBID: 1, KeywordIDs: []int{7}}, 25, 10)
	if err != nil || !reflect.DeepEqual(tmdbIDs(pool), []int{77}) {
		t.Errorf("pool = %v, %v, want the database's", tmdbIDs(pool), err)
	}
	byID, err := films.ByTMDBIDs(context.Background(), []int{3}, 25)
	if err != nil || !reflect.DeepEqual(tmdbIDs(byID), []int{3}) {
		t.Errorf("by id = %v, %v, want the database's", tmdbIDs(byID), err)
	}
}

// The in-memory pools must be the SQL ones, title for title and in the same
// order, so moving the shelves onto memory changes no shelf.
func TestSimilarCatalog_MatchesTheDatabase(t *testing.T) {
	if testing.Short() {
		t.Skip("skipping DB-dependent test in -short mode")
	}
	dbConn := openTestDB(t)
	ctx := context.Background()
	mem := openMemCatalog(t, dbConn)

	movieSQL, tvSQL := similar.NewMovieCatalog(dbConn), similar.NewTVCatalog(dbConn)
	tests := []struct {
		name        string
		sql, memory similar.Catalog
		sources     string // the most voted titles with keywords, spread over the catalog
	}{
		{"films", movieSQL, newSimilarMovieCatalog(movieSQL, mem), `
			select movie_id from movies where cardinality(keyword_ids) > 0 and vote_count > 0
			order by vote_count desc, movie_id offset 400 * $1 limit 1`},
		{"series", tvSQL, newSimilarTVCatalog(tvSQL, mem), `
			select tv_id from tv_series where cardinality(keyword_ids) > 0 and vote_count > 0
			order by vote_count desc, tv_id offset 400 * $1 limit 1`},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			compared := 0
			for i := range 3 {
				var id int
				if err := dbConn.GetContext(ctx, &id, tc.sources, i); err != nil {
					break // a small catalog runs out
				}
				src, err := tc.sql.Source(ctx, id)
				if err != nil || src == nil {
					t.Fatalf("source %d: %v, %v", id, src, err)
				}
				want, err := tc.sql.Candidates(ctx, src, 25, 500)
				if err != nil {
					t.Fatalf("database pool of %d: %v", id, err)
				}
				got, err := tc.memory.Candidates(ctx, src, 25, 500)
				if err != nil {
					t.Fatalf("memory pool of %d: %v", id, err)
				}
				if !reflect.DeepEqual(got, want) {
					t.Fatalf("pool of %d differs: memory drew %d titles, the database %d", id, len(got), len(want))
				}
				compared += len(want)
			}
			if compared == 0 {
				t.Skip("no title in this catalog shares a keyword with another")
			}
		})
	}
}
