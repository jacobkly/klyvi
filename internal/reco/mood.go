package reco

import (
	"context"
	"slices"
	"sort"

	"golang.org/x/sync/errgroup"
)

// Mood narrows a feed to one kind of evening. A mood feed holds only titles
// that fit it: the ones the user's taste reaches first, then the most voted
// titles that fit, so it stays full however little of the taste falls in
// the mood. MoodAny is the plain feed.
type Mood string

const (
	MoodAny   Mood = "any"
	MoodShort Mood = "short" // films of two hours or less
	MoodSlow  Mood = "slow"  // drama with no action
	MoodLight Mood = "light" // comedy, romance, family or animation, never horror
	MoodHeavy Mood = "heavy" // drama, war, crime or thriller, never comedy
	MoodOld   Mood = "old"   // released before 2000
)

// moods is every mood, so the cache can drop each of a user's mood feeds.
var moods = []Mood{MoodAny, MoodShort, MoodSlow, MoodLight, MoodHeavy, MoodOld}

// ParseMood reads a ?mood= value. Empty is MoodAny, and anything it does not
// know is not ok.
func ParseMood(s string) (Mood, bool) {
	if s == "" {
		return MoodAny, true
	}
	if m := Mood(s); slices.Contains(moods, m) {
		return m, true
	}
	return "", false
}

// FilmsOnly reports whether the mood holds no series. Short reads a runtime,
// which a series does not have.
func (m Mood) FilmsOnly() bool { return moodRules[m].filmsOnly }

// TMDB film genre ids the moods read. Series genres are read into the same
// space (see CanonicalTVGenres), so one rule fits both types.
const (
	genreAction    = 28
	genreAnimation = 16
	genreComedy    = 35
	genreCrime     = 80
	genreDrama     = 18
	genreFamily    = 10751
	genreHorror    = 27
	genreRomance   = 10749
	genreThriller  = 53
	genreWar       = 10752
)

// moodRule is what a title needs to fit a mood, and a narrow on top of it
// (see ruleFor). Each limit applies only when it is set.
type moodRule struct {
	anyGenres   []int // at least one of these
	allGenres   []int // every one of these
	noGenres    []int // none of these
	anyKeywords []int // at least one of these
	maxRuntime  int   // a known runtime of at most this many minutes
	fromYear    int   // a known year of at least this one
	beforeYear  int   // a known year before this one
	filmsOnly   bool
}

// moodRules holds every mood but MoodAny, which fits everything.
var moodRules = map[Mood]moodRule{
	MoodShort: {maxRuntime: 120, filmsOnly: true},
	MoodSlow:  {anyGenres: []int{genreDrama}, noGenres: []int{genreAction}},
	MoodLight: {anyGenres: []int{genreComedy, genreRomance, genreFamily, genreAnimation}, noGenres: []int{genreHorror}},
	MoodHeavy: {anyGenres: []int{genreDrama, genreWar, genreCrime, genreThriller}, noGenres: []int{genreComedy}},
	MoodOld:   {beforeYear: 2000},
}

func (r moodRule) fits(c Candidate) bool {
	f := c.Features
	if f == nil || (r.filmsOnly && c.MediaType == "tv") {
		return false
	}
	if len(r.anyGenres) > 0 && !sharesID(f.GenreIDs, r.anyGenres) {
		return false
	}
	for _, g := range r.allGenres {
		if !slices.Contains(f.GenreIDs, g) {
			return false
		}
	}
	if sharesID(f.GenreIDs, r.noGenres) {
		return false
	}
	if len(r.anyKeywords) > 0 && !sharesID(f.KeywordIDs, r.anyKeywords) {
		return false
	}
	if r.maxRuntime > 0 && (f.Runtime <= 0 || f.Runtime > r.maxRuntime) {
		return false
	}
	if (r.fromYear > 0 || r.beforeYear > 0) && f.Year <= 0 {
		return false
	}
	if r.fromYear > 0 && f.Year < r.fromYear {
		return false
	}
	if r.beforeYear > 0 && f.Year >= r.beforeYear {
		return false
	}
	return true
}

func sharesID(have, want []int) bool {
	return slices.ContainsFunc(have, func(g int) bool { return slices.Contains(want, g) })
}

// drawGenres are the genres a mood's top-up draws from: the narrow's, which
// every title needs, over the mood's own.
func (r moodRule) drawGenres() []int {
	if len(r.allGenres) > 0 {
		return r.allGenres
	}
	return r.anyGenres
}

// keepFitting returns the candidates that fit the rule, in their order.
func keepFitting(cs []Candidate, r moodRule) []Candidate {
	out := make([]Candidate, 0, len(cs))
	for _, c := range cs {
		if r.fits(c) {
			out = append(out, c)
		}
	}
	return out
}

// BuildMoodPool is BuildCandidatePool narrowed to a mood. Each type's taste
// draw keeps only what fits, then tops up with the most voted titles that
// fit: those with the rule's keywords or in its genres, or the most voted
// overall when it has neither. Taste fits keep their place ahead of the
// top-up.
func BuildMoodPool(ctx context.Context, catalog candidateSource, liked []SignalItem, cfg Config, r moodRule) ([]Candidate, error) {
	genreIDs, keywordIDs := likedFeatureIDs(liked)
	quota := seriesQuota(cfg.TVShare)
	if r.filmsOnly {
		quota = 0
	}

	var films, series []Candidate
	g, gctx := errgroup.WithContext(ctx)
	if quota < candidatePoolSize {
		g.Go(func() (err error) {
			films, err = drawMoodCandidates(gctx, r, catalog.CandidatesByTaste, catalog.SampleMovieCandidates,
				r.drawGenres(), genreIDs, keywordIDs, cfg.QualityFloorVotes, candidatePoolSize)
			return err
		})
	}
	if quota > 0 {
		g.Go(func() (err error) {
			series, err = drawMoodCandidates(gctx, r, catalog.SeriesCandidatesByTaste, catalog.SampleSeriesCandidates,
				TVGenresFor(r.drawGenres()), TVGenresFor(genreIDs), keywordIDs, cfg.QualityFloorVotes, quota)
			return err
		})
	}
	if err := g.Wait(); err != nil {
		return nil, err
	}

	films = films[:min(len(films), candidatePoolSize-len(series))]
	return mergeCandidates(films, series, candidatePoolSize), nil
}

// drawMoodCandidates is drawCandidates for one type in a mood. moodGenres is
// the rule's draw genres in that type's genre space. Keywords are the same
// ids for both types.
func drawMoodCandidates(
	ctx context.Context,
	r moodRule,
	byTaste func(ctx context.Context, genreIDs, keywordIDs []int, minVotes, limit int) ([]Candidate, error),
	popular func(ctx context.Context, limit int) ([]Candidate, error),
	moodGenres, genreIDs, keywordIDs []int, minVotes, limit int,
) ([]Candidate, error) {
	taste, err := drawCandidates(ctx, byTaste, popular, genreIDs, keywordIDs, minVotes, limit)
	if err != nil {
		return nil, err
	}
	fits := keepFitting(taste, r)
	if len(fits) >= limit {
		return fits, nil
	}

	var top []Candidate
	if len(moodGenres) > 0 || len(r.anyKeywords) > 0 {
		top, err = byTaste(ctx, moodGenres, r.anyKeywords, minVotes, limit)
	} else {
		top, err = popular(ctx, limit)
	}
	if err != nil {
		return nil, err
	}
	return mergeCandidates(fits, keepFitting(top, r), limit), nil
}

// popularFill ranks the pool titles a scorer passed over, for a mood feed
// whose taste matches run out before depth. A taste scorer drops a title
// that shares nothing with the taste, and in a mood those are what keep the
// feed full. Each type goes in its own vote order, since series votes run far
// lower than films', and MMR mixes the two under the feed's type bound.
func popularFill(pool []Candidate, ranked []Scored, cfg Config, n int, bound TypeBound) []Scored {
	have := make(map[int]bool, len(ranked))
	for _, s := range ranked {
		have[s.MediaID] = true
	}
	var films, series []Candidate
	for _, c := range pool {
		if have[c.MediaID] || c.Features == nil || c.Features.VoteCount < cfg.QualityFloorVotes {
			continue
		}
		if c.MediaType == "tv" {
			series = append(series, c)
		} else {
			films = append(films, c)
		}
	}

	rest := make([]Scored, 0, len(films)+len(series))
	for _, list := range [][]Candidate{films, series} {
		sort.SliceStable(list, func(i, j int) bool { return list[i].Features.VoteCount > list[j].Features.VoteCount })
		for i, c := range list {
			// Most voted first, on a scale from 1 down that both types share.
			score := 1 - float64(i)/float64(len(list))
			rest = append(rest, Scored{Candidate: c, Score: score, Reasons: []Reason{}})
		}
	}
	sort.SliceStable(rest, func(i, j int) bool { return rest[i].Score > rest[j].Score })
	return MMRReorderWithin(rest, n, cfg.MMRLambda, bound)
}
