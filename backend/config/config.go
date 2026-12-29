package config

import (
	"log"
	"time"

	"github.com/joeshaw/envdecode"
)

type Conf struct {
	Server   ConfServer
	DB       ConfDB
	TMDB     ConfTMDB
	Supabase ConfSupabase
	Reco     ConfReco
}

// ConfReco tunes the recommender's Tier 1/2 scoring weights. Defaults are the
// values that won the offline leave-one-out sweep (docs/plans/reco-quality.md),
// so the tuned recommender ships with no env config; override any of them to
// retune in production without a recompile. Keyword weight leading genre is the
// differentiator — do not flip that without re-running the harness.
type ConfReco struct {
	KeywordWeight     float64 `env:"RECO_KEYWORD_WEIGHT,default=0.9"`
	GenreWeight       float64 `env:"RECO_GENRE_WEIGHT,default=0.2"`
	EraWeight         float64 `env:"RECO_ERA_WEIGHT,default=0.1"`
	NegativeSimWeight float64 `env:"RECO_NEGATIVE_WEIGHT,default=0.6"`
	QualityFloorVotes int     `env:"RECO_QUALITY_FLOOR,default=25"`

	// TVShare is the share of the feed kept for series, 0 to 1. Series get
	// their own share of the candidate pool, since their vote counts run lower
	// than films', and shows fill at most this share of a film lover's feed.
	// 0 is the films-only feed and 1 the series-only feed.
	TVShare float64 `env:"RECO_TV_SHARE,default=0.4"`

	// CalibrationWeight holds the feed's genre mix near the mix of what the
	// user likes, as a cost per nat of KL divergence scaled by the top score.
	// 0 is off. 0.5 lifts MRR with crew on and keeps films-only ranking level.
	CalibrationWeight float64 `env:"RECO_CALIBRATION_WEIGHT,default=0.5"`

	// FactWeight scores the Wikidata facts a title shares with what the user
	// likes: directors, subjects, settings and source material. 0 is off, and
	// then the facts are not loaded at all. Needs the opendata job to have run.
	FactWeight float64 `env:"RECO_FACT_WEIGHT,default=0"`

	// CrewWeight scores the directors, writers, composers and show creators a
	// title shares with what the user likes. 0 is off, and then the crew is not
	// loaded at all. The index costs about 3 MB.
	CrewWeight float64 `env:"RECO_CREW_WEIGHT,default=0.8"`

	// CastWeight lifts the other titles of people the user likes: their
	// favorite people, and the cast and crew who recur in titles they liked.
	// 0 is off, and then no person is ever read.
	CastWeight float64 `env:"RECO_CAST_WEIGHT,default=0.4"`

	// RelatedKeywordWeight gives partial credit for keywords that often tag
	// the same titles as the user's liked keywords. 0 is off, and then the
	// keyword counts are not loaded at all.
	RelatedKeywordWeight float64 `env:"RECO_RELATED_KEYWORD_WEIGHT,default=0"`

	// WalkWeight adds a random walk from liked titles through shared keywords
	// and top-billed cast. 0 is off, and then the cast is not loaded at all.
	// WalkBeta is how hard the walk discounts famous titles.
	WalkWeight float64 `env:"RECO_WALK_WEIGHT,default=0"`
	WalkBeta   float64 `env:"RECO_WALK_BETA,default=0.5"`

	// CoLikedWeight credits titles other users liked along with the user's
	// liked titles, from the co_liked table the nightly /coliked job fills.
	// 0 is off, and then the table is never read. CoLikedShrink is the k in
	// n/(n+k) that keeps a pair few users share from counting much.
	CoLikedWeight float64 `env:"RECO_COLIKED_WEIGHT,default=0"`
	CoLikedShrink float64 `env:"RECO_COLIKED_SHRINK,default=10"`

	// PlotWeight scores how alike a title's story is to the stories of the
	// user's liked titles, from the Wikipedia plot vectors the weekly /plots
	// job stores. 0 is off, and then the vectors are not loaded at all. They
	// cost about 1.5 KB a title, some 25 MB for the catalog.
	PlotWeight float64 `env:"RECO_PLOT_WEIGHT,default=0"`

	// SimilarPlotWeight blends how alike two stories are into the "more like
	// this" shelves, beside the keyword (0.9) and genre (0.2) weights, and lets
	// the titles with the nearest plots join a shelf. 0 is off.
	SimilarPlotWeight float64 `env:"RECO_SIMILAR_PLOT_WEIGHT,default=0"`

	// UseIDF turns on global inverse-document-frequency weighting of taste
	// features — it damps catalog-ubiquitous genres/keywords so a diverse taste
	// leans on its discriminative signal. Off by default: the offline
	// leave-one-out sweep found it roughly neutral (a small recall@10 gain
	// against a recall@50/MRR cost), so it ships available but not on. Its real
	// payoff is a less repetitive feed, which the offline metric can't score —
	// set RECO_USE_IDF=true to A/B it live. Requires feature_stats to be
	// populated (seed-catalog -refresh-feature-stats).
	UseIDF bool `env:"RECO_USE_IDF,default=false"`

	// CatalogRefresh is how often the in-memory catalog reads what changed.
	// The feed and the similar shelves draw their candidates from memory
	// instead of shipping up to about 1,200 rows from the database per
	// request. The whole catalog is read again once a day. 0 turns the
	// in-memory catalog off and both read the database as before.
	CatalogRefresh time.Duration `env:"RECO_CATALOG_REFRESH,default=2m"`
}

type ConfServer struct {
	Port         int           `env:"SERVER_PORT,required"`
	TimeoutRead  time.Duration `env:"SERVER_TIMEOUT_READ,required"`
	TimeoutWrite time.Duration `env:"SERVER_TIMEOUT_WRITE,required"`
	TimeoutIdle  time.Duration `env:"SERVER_TIMEOUT_IDLE,required"`

	// AllowedOrigins is a comma-separated list of CORS origins (e.g.
	// "http://localhost:3000,https://klyvi.app"). Optional — defaults
	// to localhost dev origins when unset.
	AllowedOrigins string `env:"ALLOWED_ORIGINS"`

	// RateLimitRPM / RateLimitBurst tune the global per-IP rate limiter on the
	// /v1 surface. Optional; the defaults suit a public catalog where a single
	// page load fires several requests.
	RateLimitRPM   int `env:"SERVER_RATELIMIT_RPM,default=120"`
	RateLimitBurst int `env:"SERVER_RATELIMIT_BURST,default=40"`

	// AdminUserIDs is a comma-separated list of Supabase user ids that may
	// open the admin pages. Optional; empty leaves the admin routes off.
	AdminUserIDs string `env:"ADMIN_USER_IDS"`
}

type ConfDB struct {
	Host     string `env:"DB_HOST,required"`
	Port     int    `env:"DB_PORT,required"`
	Username string `env:"DB_USER,required"`
	Password string `env:"DB_PASS,required"`
	DBName   string `env:"DB_NAME,required"`
	SSLMode  string `env:"DB_SSLMODE,required"`
}

type ConfTMDB struct {
	APIKey string `env:"TMDB_API_KEY,required"`
}

// ConfSupabase holds the verification-side knobs for Supabase JWTs. Issuer
// and Audience are optional; when unset, those claim checks are skipped.
//
// URL + ServiceRoleKey enable the two server-brokered Supabase features:
// avatar storage and auth-user deletion. Optional — when unset, those two
// endpoints return an explicit "not configured" error and everything else
// works. The service-role key is server-side only and must never reach a
// client bundle.
type ConfSupabase struct {
	JWKSURL  string `env:"SUPABASE_JWKS_URL,required"`
	Issuer   string `env:"SUPABASE_JWT_ISSUER"`
	Audience string `env:"SUPABASE_JWT_AUDIENCE"`

	URL            string `env:"SUPABASE_URL"`
	ServiceRoleKey string `env:"SUPABASE_SERVICE_ROLE_KEY"`
	StorageBucket  string `env:"SUPABASE_STORAGE_BUCKET,default=avatars"`
}

func New() *Conf {
	var c Conf
	if err := envdecode.StrictDecode(&c); err != nil {
		log.Fatalf("Failed to decode: %s", err)
	}

	return &c
}

func NewDB() *ConfDB {
	var c ConfDB
	if err := envdecode.StrictDecode(&c); err != nil {
		log.Fatalf("Failed to decode: %s", err)
	}

	return &c
}

func NewTMDB() *ConfTMDB {
	var c ConfTMDB
	if err := envdecode.StrictDecode(&c); err != nil {
		log.Fatalf("Failed to decode: %s", err)
	}
	return &c
}

func NewSupabase() *ConfSupabase {
	var c ConfSupabase
	if err := envdecode.StrictDecode(&c); err != nil {
		log.Fatalf("Failed to decode: %s", err)
	}
	return &c
}
