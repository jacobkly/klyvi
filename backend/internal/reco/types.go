package reco

import (
	"slices"

	"github.com/google/uuid"
)

// MediaFeatures is the feature view of a media item the recommender uses
// at scoring time. Built from the `movies` cache (no precomputed feature
// table yet — future work). All TV-side fields are stubbed because the
// movies recommender is built first; TV reco is later work.
type MediaFeatures struct {
	MediaID     int     `json:"media_id"`
	MediaType   string  `json:"media_type"`
	GenreIDs    []int   `json:"genre_ids"`
	KeywordIDs  []int   `json:"keyword_ids"`
	Year        int     `json:"year"` // 0 if unknown
	VoteAverage float64 `json:"vote_average"`
	VoteCount   int     `json:"vote_count"`
	// Runtime is a film's length in minutes, 0 when unknown and for a
	// series. Only the short mood reads it.
	Runtime int `json:"-"`
	// FactIDs are the title's open-data facts (see FactIndex), nil when
	// Wikidata did not match it or the fact term is off.
	FactIDs []int `json:"-"`
	// CrewIDs are the TMDB person ids of the title's directors, writers,
	// composers and, for a series, creators (see CrewJobs), nil when its
	// credits are not cached or the crew term is off.
	CrewIDs []int `json:"-"`
	// CastIDs are the TMDB person ids of the title's top CastTop billed cast,
	// nil when its credits are not cached or the walk is off.
	CastIDs []int `json:"-"`
	// Plot is the title's centered unit plot vector (see PlotIndex), nil
	// when its Wikipedia article has no plot section or the plot term is off.
	Plot []float32 `json:"-"`
}

// Candidate is a media item the orchestrator may rank for a user. Features
// can be nil for Tier 0 (cold start) — Tier 1+ require populated features.
//
// The display fields (TMDBID, Title, PosterPath, BackdropPath, ReleaseYear,
// VoteAverage) are populated by the catalog adapter so the feed handler can
// return everything the frontend needs to render a card without an N+1
// follow-up lookup. The scorers themselves do not read these fields — they
// ride through the embedding into Scored unchanged.
//
// Overview, Runtime, SeasonCount and Genres are filled only on the ranked
// feed, after scoring (see CardDetails), so the candidate pool never carries
// them. A series has a season count where a film has a runtime.
type Candidate struct {
	MediaID      int            `json:"media_id"`
	MediaType    string         `json:"media_type"`
	TMDBID       int            `json:"tmdb_id"`
	Title        string         `json:"title"`
	PosterPath   string         `json:"poster_path"`
	BackdropPath string         `json:"backdrop_path"`
	ReleaseYear  int            `json:"release_year"`
	VoteAverage  float64        `json:"vote_average"`
	Overview     string         `json:"overview"`
	Runtime      int            `json:"runtime"`
	SeasonCount  int            `json:"season_count"`
	Genres       []string       `json:"genres"`
	Features     *MediaFeatures `json:"features"`
}

// CardDetails is the text a feed card shows beyond its artwork and title:
// the synopsis, the genre names in TMDB's order, and the runtime in minutes
// for a film or the season count for a series (0 when unknown, and 0 for the
// field the other type has).
type CardDetails struct {
	Overview    string
	Runtime     int
	Genres      []string
	SeasonCount int
}

// Scored is a ranked Candidate plus the score and structured reasons
// (used for paid-tier explanations and for harness/debug output).
type Scored struct {
	Candidate
	Score   float64  `json:"score"`
	Reasons []Reason `json:"reasons"`
	// raisedBy is what each liked person added to Score. The rerank counts
	// it for only a few titles a person (see personCap).
	raisedBy []personLift
}

// Reason is a single explainability token attached to a Scored item.
// Kind "because" names a title the user rated highly that the pick shares
// keywords with: ID is that title's TMDB id and Name its title, always set.
// Kind "person" names someone the user likes who worked on the pick: ID is
// their TMDB person id and Name their name, always set.
// Otherwise Kind is "keyword" or "genre"; ID is the TMDB feature id; Name is the
// human-readable label resolved server-side from the movies cache (empty
// when the catalog doesn't carry the name for that id — frontend can
// render the id as a fallback or hide it).
type Reason struct {
	Kind string `json:"kind"`
	ID   int    `json:"id"`
	Name string `json:"name,omitempty"`
}

// SignalItem is one piece of user signal — a media item with the weighted
// strength of the user's preference. Positive = liked, negative = disliked.
type SignalItem struct {
	MediaID  int
	Weight   float64
	Features *MediaFeatures
}

// UserContext bundles everything a Scorer needs to know about the user.
// SeenMediaIDs is the union of interaction-touched and watchlist-tracked
// items — candidates with these ids are filtered out before scoring.
type UserContext struct {
	UserID       uuid.UUID
	Liked        []SignalItem
	Disliked     []SignalItem
	SeenMediaIDs map[int]bool
	// People are the people the user likes and their titles, nil when the
	// people term is off.
	People *PeopleMatches
}

// Config holds the tunable constants used by the signal pipeline and
// scorers. All defaults can be overridden by the orchestrator's caller.
type Config struct {
	// Base weights per interaction kind (signed; multiplied by rating_adjust + recency_decay).
	BaseLogged     float64
	BaseRated      float64
	BaseDismissed  float64
	BaseSaved      float64
	BaseClicked    float64
	BaseImpression float64

	// Recency decay: weight *= exp(-age_days / HalfLifeDays * ln(2)).
	HalfLifeDays float64

	// Tier-1 / Tier-2 scoring knobs.
	NegativeSimWeight float64 // α in: score = sim(pos) − α * sim(neg)
	QualityFloorVotes int     // candidates with vote_count below this are dropped from Tier 1
	GenreWeight       float64
	KeywordWeight     float64
	EraWeight         float64

	// MMR diversification.
	MMRLambda float64

	// Result size.
	FeedSize int

	// TVShare is the share of the feed kept for series, 0 to 1. It sizes the
	// series draw in the candidate pool, since series vote counts run lower
	// than films' and a pool drawn by votes alone would hold almost no shows.
	// Films fill whatever share the series catalog cannot. It also bounds the
	// ranked feed, so shows cannot take over a film lover's feed (see
	// FeedTypeBound). 0 is the films-only feed and 1 the series-only feed.
	TVShare float64

	// CalibrationWeight holds the feed's genre mix near the mix of the user's
	// likes. MMR pays this much, times the pool's top score, per nat of KL
	// divergence between the two (see Calibration). 0 turns it off.
	CalibrationWeight float64

	// FactWeight scores the open-data facts a candidate shares with the
	// user's likes: directors, main subjects, settings and source material
	// from Wikidata, weighted by rarity. Titles with no facts score the same
	// at any weight. 0 turns it off.
	FactWeight float64

	// CrewWeight scores the directors, writers, composers and show creators
	// a candidate shares with the user's likes, weighted by rarity. Titles
	// with no cached credits score the same at any weight. 0 turns it off.
	CrewWeight float64

	// RelatedKeywordWeight gives partial credit for keywords that often tag
	// the same titles as the user's liked keywords ("bank robbery" for
	// "heist"), scaled by how often. An exact match gets none on top. 0 turns
	// it off.
	RelatedKeywordWeight float64

	// WalkWeight adds a random walk from the user's liked titles through
	// shared keywords and top-billed cast to other titles (RP3beta), scaled
	// so the best title in the pool gets the whole weight. 0 turns it off.
	WalkWeight float64
	// WalkBeta is how hard the walk discounts famous titles: a title's walk
	// score is divided by its vote count to this power. 0 does not discount.
	WalkBeta float64

	// CoLikedWeight credits titles other Klyvi users liked along with the
	// user's liked titles, each pair trusted n/(n+CoLikedShrink) by how many
	// users share it. With no counts it adds nothing. 0 turns it off.
	CoLikedWeight float64
	CoLikedShrink float64

	// PlotWeight scores how alike a candidate's story is to the stories of
	// the liked titles nearest it, from their Wikipedia plot vectors (see
	// plotScore), 0 to 1 before the weight. Titles without a plot vector
	// score the same at any weight. 0 turns it off.
	PlotWeight float64

	// CastWeight lifts the titles of people the user likes: their favorites,
	// and the cast and crew who recur in titles they liked. Those titles also
	// join the pool, sharing a genre or keyword or not. A favorite adds up to
	// this share of the pool's best score. 0 turns it off.
	CastWeight float64
	// CastTop is how deep in a liked title's billing a cast member counts.
	CastTop int
	// CastMinTitles is how many liked titles someone must be in to count
	// without being a favorite.
	CastMinTitles int
}

// DefaultConfig is the starting point. All values are tunable via
// orchestrator construction.
func DefaultConfig() Config {
	return Config{
		BaseLogged:     1.0,
		BaseRated:      1.0, // scaled by rating_adjust
		BaseDismissed:  -2.0,
		BaseSaved:      1.2,
		BaseClicked:    0.3,
		BaseImpression: -0.05,
		HalfLifeDays:   120,

		// Weights tuned by the leave-one-out harness over coherent tastes
		// (docs/plans/reco-quality.md): keyword-weighting beats genre-only
		// decisively, and a moderate keyword lead (0.9 vs 0.2) maximises
		// recall without starving genre breadth. Overridable via RECO_* env.
		NegativeSimWeight: 0.6,
		QualityFloorVotes: 25,
		WalkBeta:          0.5,
		CoLikedShrink:     10,
		CastTop:           5,
		CastMinTitles:     3,
		GenreWeight:       0.2,
		KeywordWeight:     0.9,
		EraWeight:         0.1,

		MMRLambda: 0.7,
		FeedSize:  30,
		TVShare:   0.4,
	}
}

// FeedMedia is which media a feed holds: films and series mixed, or one of
// them alone.
type FeedMedia string

const (
	FeedAll    FeedMedia = "all"
	FeedMovies FeedMedia = "movie"
	FeedTV     FeedMedia = "tv"
)

// feedMedia is every FeedMedia, so the cache can drop each variant of a feed.
var feedMedia = []FeedMedia{FeedAll, FeedMovies, FeedTV}

// ParseFeedMedia reads a feed's ?media= value. Empty is the mixed feed, and
// ok is false for anything else the feed does not know.
func ParseFeedMedia(s string) (media FeedMedia, ok bool) {
	if s == "" {
		return FeedAll, true
	}
	if m := FeedMedia(s); slices.Contains(feedMedia, m) {
		return m, true
	}
	return "", false
}

// ForMedia is the config that ranks a feed of the given media. A films-only
// feed runs at TV share 0 and a series-only feed at 1, so the pool draws only
// that type. The mixed feed keeps the configured share.
func (c Config) ForMedia(m FeedMedia) Config {
	switch m {
	case FeedMovies:
		c.TVShare = 0
	case FeedTV:
		c.TVShare = 1
	}
	return c
}
