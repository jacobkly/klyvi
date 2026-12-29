package main

import (
	"context"

	"klyvi-api/internal/movies"
	"klyvi-api/internal/reco"
	"klyvi-api/internal/tv"
)

// catalogAdapter is the same shape as cmd/api's adapter but local to the
// harness binary. Both binaries need to bridge the movies and series
// repositories onto reco's Candidate type; extracting the wiring to a shared
// package is future cleanup.
//
// facts and crew put each title's Wikidata facts and crew on its features, as
// the API's reco.NewFactCatalog does, and the scorers weigh shared ids by them.
type catalogAdapter struct {
	repo   *movies.Repository
	tvRepo *tv.Repository
	facts  *reco.FactIndex
	crew   *reco.FactIndex
	// related is the related-keyword index the harness scorer uses. It is
	// not on the features, so it rides here only for tier1.
	related *reco.RelatedKeywords
	// cast is each title's top-billed cast, put on its features like the
	// crew, and walk the node degrees the walk term splits its steps by.
	cast *reco.FactIndex
	walk *reco.WalkGraph
	// plots is each title's Wikipedia plot vector, put on its features.
	plots *reco.PlotIndex
	// people finds liked people and their titles, read only when the cast
	// weight is above 0.
	people reco.PeopleSource
}

// withPeople finds the people behind the user's likes and adds their titles to
// the pool, as the orchestrator does. It changes nothing at a cast weight of 0.
func (a *catalogAdapter) withPeople(ctx context.Context, cfg reco.Config, user *reco.UserContext, favorites []int, pool []reco.Candidate, seen map[int]bool) ([]reco.Candidate, error) {
	user.People = nil
	if cfg.CastWeight <= 0 || len(user.Liked) == 0 {
		return pool, nil
	}
	m, err := reco.LoadPeople(ctx, a.people, user.Liked, favorites, seen, cfg)
	if err != nil {
		return nil, err
	}
	user.People = m
	return reco.AddPersonTitles(ctx, a, pool, m, seen)
}

// tier1 is the scorer the harness evaluates, with every side index the
// catalog holds.
func (a *catalogAdapter) tier1(cfg reco.Config, idf *reco.MediaIDF) *reco.Tier1 {
	return reco.NewTier1(cfg).WithIDF(idf).WithFacts(a.facts).WithCrew(a.crew).
		WithRelatedKeywords(a.related).WithWalk(a.walk)
}

func newCatalogAdapter(repo *movies.Repository, tvRepo *tv.Repository, facts, crew *reco.FactIndex) *catalogAdapter {
	return &catalogAdapter{repo: repo, tvRepo: tvRepo, facts: facts, crew: crew}
}

func (a *catalogAdapter) SampleMovieCandidates(ctx context.Context, limit int) ([]reco.Candidate, error) {
	rows, err := a.repo.ListCandidatesForReco(ctx, limit)
	if err != nil {
		return nil, err
	}
	return a.rowsToCandidates(rows), nil
}

// CandidatesByMediaIDs looks the ids up as films, then sends the ids no film
// matched to the series cache, as the API's adapter does, so a history that
// holds series resolves their features.
func (a *catalogAdapter) CandidatesByMediaIDs(ctx context.Context, mediaIDs []int) ([]reco.Candidate, error) {
	rows, err := a.repo.CandidatesByMediaIDs(ctx, mediaIDs)
	if err != nil {
		return nil, err
	}
	cands := a.rowsToCandidates(rows)

	found := make(map[int]bool, len(cands))
	for _, c := range cands {
		found[c.MediaID] = true
	}
	var rest []int
	for _, id := range mediaIDs {
		if !found[id] {
			rest = append(rest, id)
		}
	}
	if len(rest) == 0 {
		return cands, nil
	}
	seriesRows, err := a.tvRepo.CandidatesByMediaIDs(ctx, rest)
	if err != nil {
		return nil, err
	}
	return append(cands, a.seriesToCandidates(seriesRows)...), nil
}

func (a *catalogAdapter) CandidatesByTaste(ctx context.Context, genreIDs, keywordIDs []int, minVotes, limit int) ([]reco.Candidate, error) {
	rows, err := a.repo.ListCandidatesByTaste(ctx, genreIDs, keywordIDs, minVotes, limit)
	if err != nil {
		return nil, err
	}
	return a.rowsToCandidates(rows), nil
}

func (a *catalogAdapter) SampleSeriesCandidates(ctx context.Context, limit int) ([]reco.Candidate, error) {
	rows, err := a.tvRepo.ListCandidatesForReco(ctx, limit)
	if err != nil {
		return nil, err
	}
	return a.seriesToCandidates(rows), nil
}

func (a *catalogAdapter) SeriesCandidatesByTaste(ctx context.Context, genreIDs, keywordIDs []int, minVotes, limit int) ([]reco.Candidate, error) {
	rows, err := a.tvRepo.ListCandidatesByTaste(ctx, genreIDs, keywordIDs, minVotes, limit)
	if err != nil {
		return nil, err
	}
	return a.seriesToCandidates(rows), nil
}

// seriesToCandidates is rowsToCandidates for the series cache, with genres
// read into the film genre space as the API's adapter does.
func (a *catalogAdapter) seriesToCandidates(rows []tv.RecoCandidateRow) []reco.Candidate {
	cands := make([]reco.Candidate, 0, len(rows))
	for _, row := range rows {
		year := 0
		if row.FirstAirDate != nil && row.FirstAirDate.Valid {
			year = row.FirstAirDate.Time.Year()
		}
		cands = append(cands, reco.Candidate{
			MediaID:   row.MediaID,
			MediaType: "tv",
			TMDBID:    row.TVID,
			Title:     deref(row.Name),
			Features: &reco.MediaFeatures{
				MediaID:     row.MediaID,
				MediaType:   "tv",
				GenreIDs:    reco.CanonicalTVGenres(row.GenreIDs),
				KeywordIDs:  row.KeywordIDs,
				Year:        year,
				VoteAverage: row.VoteAverage,
				VoteCount:   row.VoteCount,
				FactIDs:     a.facts.IDs("tv", row.TVID),
				CrewIDs:     a.crew.IDs("tv", row.TVID),
				CastIDs:     a.cast.IDs("tv", row.TVID),
				Plot:        a.plots.Vector("tv", row.TVID),
			},
		})
	}
	return cands
}

func (a *catalogAdapter) rowsToCandidates(rows []movies.RecoCandidateRow) []reco.Candidate {
	cands := make([]reco.Candidate, 0, len(rows))
	for _, row := range rows {
		year := 0
		if row.ReleaseDate != nil && row.ReleaseDate.Valid {
			year = row.ReleaseDate.Time.Year()
		}
		cands = append(cands, reco.Candidate{
			MediaID:   row.MediaID,
			MediaType: "movie",
			TMDBID:    row.MovieID,
			Title:     deref(row.Title),
			Features: &reco.MediaFeatures{
				MediaID:     row.MediaID,
				MediaType:   "movie",
				GenreIDs:    row.GenreIDs,
				KeywordIDs:  row.KeywordIDs,
				Year:        year,
				VoteAverage: row.VoteAverage,
				VoteCount:   row.VoteCount,
				FactIDs:     a.facts.IDs("movie", row.MovieID),
				CrewIDs:     a.crew.IDs("movie", row.MovieID),
				CastIDs:     a.cast.IDs("movie", row.MovieID),
				Plot:        a.plots.Vector("movie", row.MovieID),
			},
		})
	}
	return cands
}

// deref returns the string pointed to, or "" if the pointer is nil.
func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}
