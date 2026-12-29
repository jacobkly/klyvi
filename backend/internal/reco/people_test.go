package reco

import (
	"context"
	"math"
	"reflect"
	"slices"
	"sync/atomic"
	"testing"

	"github.com/google/uuid"
)

const (
	gosling = 30614
	other   = 7
)

// fakePeople serves credits and titles from memory and counts its reads.
type fakePeople struct {
	favorites []int
	credits   []TitlePerson
	titles    map[string][]PersonTitle // by media type
	reads     atomic.Int32
}

func (f *fakePeople) FavoriteIDs(context.Context, uuid.UUID) ([]int, error) {
	f.reads.Add(1)
	return f.favorites, nil
}

func (f *fakePeople) TitlePeople(_ context.Context, mediaIDs []int, castTop int, _ []string) ([]TitlePerson, error) {
	f.reads.Add(1)
	var out []TitlePerson
	for _, c := range f.credits {
		if slices.Contains(mediaIDs, c.MediaID) && c.Billing < castTop {
			out = append(out, c)
		}
	}
	return out, nil
}

func (f *fakePeople) TitlesByPeople(_ context.Context, mediaType string, personIDs, seen []int, _, _ int) ([]PersonTitle, error) {
	f.reads.Add(1)
	var out []PersonTitle
	for _, t := range f.titles[mediaType] {
		if slices.Contains(personIDs, t.PersonID) && !slices.Contains(seen, t.MediaID) {
			out = append(out, t)
		}
	}
	return out, nil
}

func liking(ids ...int) []SignalItem {
	out := make([]SignalItem, len(ids))
	for i, id := range ids {
		out[i] = SignalItem{MediaID: id, Weight: 1}
	}
	return out
}

func weightsOf(people []LikedPerson) map[int]float64 {
	m := map[int]float64{}
	for _, p := range people {
		m[p.ID] = p.Weight
	}
	return m
}

func TestLikedPeople(t *testing.T) {
	cfg := DefaultConfig()
	cfg.CastMinTitles = 2
	tests := []struct {
		name      string
		credits   []TitlePerson
		favorites []int
		want      []int // who is liked, strongest first
	}{
		{"one favorite is enough", nil, []int{other}, []int{other}},
		{"one liked title is not", []TitlePerson{{1, gosling, 0}}, nil, nil},
		{"two liked titles are", []TitlePerson{{1, gosling, 0}, {2, gosling, 0}}, nil, []int{gosling}},
		{"two jobs on one title are one title", []TitlePerson{{1, gosling, 0}, {1, gosling, 2}}, nil, nil},
		{"titles that are not liked do not count", []TitlePerson{{1, gosling, 0}, {9, gosling, 0}}, nil, nil},
		{"leads come before supporting cast",
			[]TitlePerson{{1, other, 4}, {2, other, 4}, {1, gosling, 0}, {2, gosling, 0}}, nil, []int{gosling, other}},
		{"a favorite comes first and once",
			[]TitlePerson{{1, gosling, 0}, {2, gosling, 0}, {1, other, 0}, {2, other, 0}}, []int{gosling}, []int{gosling, other}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var got []int
			for _, p := range LikedPeople(cfg, liking(1, 2, 3), tt.credits, tt.favorites) {
				if p.Weight <= 0 || p.Weight > 1 {
					t.Errorf("person %d weighs %v, want 0 to 1", p.ID, p.Weight)
				}
				got = append(got, p.ID)
			}
			if !slices.Equal(got, tt.want) {
				t.Errorf("liked %v, want %v", got, tt.want)
			}
		})
	}
}

func TestLikedPeople_StopsAtTheLimitWithFavoritesFirst(t *testing.T) {
	cfg := DefaultConfig()
	cfg.CastMinTitles = 1
	var credits []TitlePerson
	for i := range maxLikedPeople + 10 {
		credits = append(credits, TitlePerson{1, 100 + i, 0})
	}
	got := LikedPeople(cfg, liking(1), credits, []int{gosling})
	if len(got) != maxLikedPeople || got[0].ID != gosling {
		t.Errorf("got %d people opening on %d, want %d opening on the favorite", len(got), got[0].ID, maxLikedPeople)
	}
}

func TestMatchPeople_AProlificPersonWeighsLess(t *testing.T) {
	m := MatchPeople([]LikedPerson{{gosling, 1}, {other, 1}}, []PersonTitle{
		{PersonID: gosling, MediaID: 1, Total: 20},
		{PersonID: other, MediaID: 2, Total: 180},
	})
	if m.weights[gosling] <= m.weights[other] || m.weights[other] <= 0 {
		t.Errorf("weights = %v, want the person with fewer titles ahead", m.weights)
	}
}

// matchesFor pairs people at full weight with the titles they made.
func matchesFor(titles ...PersonTitle) *PeopleMatches {
	var people []LikedPerson
	for _, t := range titles {
		if !slices.ContainsFunc(people, func(p LikedPerson) bool { return p.ID == t.PersonID }) {
			people = append(people, LikedPerson{t.PersonID, 1})
		}
	}
	return MatchPeople(people, titles)
}

// Both tiers add the same people term: a title scores without sharing a genre
// or keyword, the size of its cast does not matter, and the person is its
// first reason of at most three.
func TestPeopleTerm(t *testing.T) {
	feat := func(id, genre int, cast ...int) *MediaFeatures {
		return &MediaFeatures{MediaID: id, MediaType: "movie", GenreIDs: []int{genre}, KeywordIDs: []int{genre, genre + 1, genre + 2},
			VoteCount: 100, CastIDs: cast}
	}
	ensemble := []int{gosling}
	for i := range 39 {
		ensemble = append(ensemble, 1000+i)
	}
	cands := []Candidate{
		{MediaID: 2, MediaType: "movie", Features: feat(2, 18)},              // their taste, not his
		{MediaID: 3, MediaType: "movie", Features: feat(3, 35, gosling)},     // his, nothing shared
		{MediaID: 4, MediaType: "movie", Features: feat(4, 35, ensemble...)}, // the same in a huge cast
		{MediaID: 5, MediaType: "movie", Features: feat(5, 35)},              // neither
		{MediaID: 6, MediaType: "movie", Features: feat(6, 18, gosling)},     // both
	}
	people := matchesFor(
		PersonTitle{PersonID: gosling, Name: "Ryan Gosling", MediaID: 3},
		PersonTitle{PersonID: gosling, Name: "Ryan Gosling", MediaID: 4},
		PersonTitle{PersonID: gosling, Name: "Ryan Gosling", MediaID: 6},
	)
	saved := &gatedProfiles{release: make(chan struct{})}
	close(saved.release)
	tiers := map[string]func(Config) Scorer{
		"tier1": func(cfg Config) Scorer { return NewTier1(cfg) },
		"tier2": func(cfg Config) Scorer { return NewTier2(cfg, saved) },
	}
	for name, tier := range tiers {
		t.Run(name, func(t *testing.T) {
			run := func(cfg Config, m *PeopleMatches) map[int]Scored {
				t.Helper()
				user := &UserContext{People: m, Liked: []SignalItem{{MediaID: 1, Weight: 1, Features: feat(1, 18)}}}
				out, err := tier(cfg).Score(context.Background(), user, cands)
				if err != nil {
					t.Fatal(err)
				}
				byID := map[int]Scored{}
				for _, s := range out {
					byID[s.MediaID] = s
				}
				return byID
			}
			cfg := DefaultConfig()
			off := run(cfg, nil)
			if len(off) != 2 {
				t.Fatalf("without people %d titles score, want the 2 that share a genre", len(off))
			}
			if zero := run(cfg, people); !reflect.DeepEqual(zero, off) {
				t.Errorf("weight 0 changed the scores:\ngot  %+v\nwant %+v", zero, off)
			}

			cfg.CastWeight = 0.5
			on := run(cfg, people)
			bonus := 0.5 * off[2].Score
			if math.Abs(on[3].Score-bonus) > 1e-9 || on[3].Score != on[4].Score {
				t.Errorf("small cast %v, huge cast %v, want both %v", on[3].Score, on[4].Score, bonus)
			}
			if math.Abs(on[6].Score-off[6].Score-bonus) > 1e-9 || on[2].Score != off[2].Score {
				t.Errorf("scores moved from %v and %v to %v and %v, want only the first up by %v",
					off[6].Score, off[2].Score, on[6].Score, on[2].Score, bonus)
			}
			if _, ok := on[5]; ok {
				t.Error("a title with no shared feature and no liked person scored")
			}
			want := Reason{Kind: PersonKind, ID: gosling, Name: "Ryan Gosling"}
			for _, id := range []int{3, 4, 6} {
				if r := on[id].Reasons; len(r) == 0 || r[0] != want || len(r) > maxReasons {
					t.Errorf("title %d reasons = %+v, want at most %d opening on %+v", id, r, maxReasons, want)
				}
			}
		})
	}
}

// Someone the crew term already counted adds only what is left of their bonus.
func TestPeopleTerm_DoesNotCountCrewTwice(t *testing.T) {
	directed := Candidate{MediaID: 2, Features: &MediaFeatures{MediaID: 2, CrewIDs: []int{gosling, other}}}
	m := matchesFor(PersonTitle{PersonID: gosling, Name: "Ryan Gosling", MediaID: 2})
	tests := []struct {
		name   string
		pooled float64 // the crew term's weight for him, which his title gets 0.5/2 of
		want   float64 // what the people term adds, of a full bonus of 5
	}{
		{"not counted by the crew term", 0, 5},
		{"counted for less than the bonus", 4, 4},
		{"counted for more than the bonus", 40, 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			cfg := Config{CastWeight: 0.5, CrewWeight: 0.5}
			got := m.lift(cfg, map[int]float64{gosling: tt.pooled}, []Scored{{Candidate: directed, Score: 10}})
			if added := got[0].Score - 10; math.Abs(added-tt.want) > 1e-9 {
				t.Errorf("added %v, want %v", added, tt.want)
			}
		})
	}
}

// A title a person brought in scores by the person alone. The taste draw
// passed it over, so a small weight must not put it ahead of the pool.
func TestPeopleTerm_BroughtTitlesScoreByTheirPeople(t *testing.T) {
	title := func(id int, score float64) Scored { return Scored{Candidate: Candidate{MediaID: id}, Score: score} }
	m := matchesFor(
		PersonTitle{PersonID: gosling, Name: "Ryan Gosling", MediaID: 2},
		PersonTitle{PersonID: gosling, Name: "Ryan Gosling", MediaID: 3},
	)
	m.brought[2], m.brought[3] = true, true

	scores := map[int]float64{}
	for _, s := range m.lift(Config{CastWeight: 0.1}, nil, []Scored{title(1, 10), title(2, 10), title(3, 0), title(4, 5)}) {
		scores[s.MediaID] = s.Score
	}
	// The full bonus is 1. The perfect match earns it twice, the other once.
	want := map[int]float64{1: 10, 2: 2, 3: 1, 4: 5}
	for id, w := range want {
		if math.Abs(scores[id]-w) > 1e-9 {
			t.Errorf("title %d scores %v, want %v", id, scores[id], w)
		}
	}
}

// One person's bonus counts for two titles in the first twenty. Their other
// titles keep the place their own score earns.
func TestPersonCap(t *testing.T) {
	var scored []Scored
	raised := func(id int, own, bonus float64) Scored {
		return Scored{Candidate: Candidate{MediaID: id, MediaType: "movie"}, Score: own + bonus,
			raisedBy: []personLift{{gosling, bonus}}}
	}
	for i := range 10 {
		scored = append(scored, raised(100+i, 1, 50)) // here only for him
	}
	scored = append(scored, raised(200, 40, 1)) // a sequel their taste picks anyway
	for i := range 40 {
		scored = append(scored, Scored{Candidate: Candidate{MediaID: 300 + i, MediaType: "movie"}, Score: 30 - float64(i)/10})
	}

	got := idsOf(MMRReorder(scored, 40, 1))
	first := got[:personCapWindow]
	his := 0
	for _, id := range first {
		if id < 200 {
			his++
		}
	}
	if his != personCap {
		t.Errorf("he brought %d of the first %d places, want %d: %v", his, personCapWindow, personCap, first)
	}
	if first[2] != 200 {
		t.Errorf("place 3 is %d, want 200 on its own score: %v", first[2], first)
	}
	if !slices.ContainsFunc(got[personCapWindow:], func(id int) bool { return id < 200 }) {
		t.Errorf("none of his titles return after place %d: %v", personCapWindow, got)
	}
	if short := idsOf(MMRReorder(scored, 15, 1)); !slices.Equal(short, got[:15]) {
		t.Errorf("a shorter feed is not a prefix of a longer one:\n%v\n%v", short, got[:15])
	}
}

// goslingWorld is a user who liked three thrillers with Ryan Gosling, a
// catalog full of thrillers, and one unseen comedy of his that shares no
// genre and no keyword with anything they liked.
func goslingWorld() (moodCatalog, rowsSignal, *fakePeople) {
	const comedy = 500
	cat := moodCatalog{history: map[int]*MediaFeatures{}}
	var rated rowsSignal
	src := &fakePeople{titles: map[string][]PersonTitle{}}
	for id := 1; id <= 3; id++ {
		cat.history[id] = pick(id, "movie", []int{53}, []int{10, 11}).Features
		rated = append(rated, InteractionRow{MediaID: id, MediaType: "movie", Kind: "rated", Rating: ptrInt(95)})
		src.credits = append(src.credits, TitlePerson{id, gosling, 0})
		src.titles["movie"] = append(src.titles["movie"], PersonTitle{gosling, "Ryan Gosling", id, 900, 4})
	}
	// A few close matches, then thrillers that share only the genre.
	for i := range candidatePoolSize {
		var kws []int
		if i < 6 {
			kws = []int{10}
		}
		cat.films = append(cat.films, pick(1000+i, "movie", []int{53}, kws))
	}
	cat.history[comedy] = pick(comedy, "movie", []int{35}, []int{77}).Features
	src.titles["movie"] = append(src.titles["movie"], PersonTitle{gosling, "Ryan Gosling", comedy, 800, 4})
	return cat, rated, src
}

// The case the people term is for: they like an actor, and an unseen title of
// his with nothing else in common comes up, high, and says why.
func TestFeed_FollowsALikedPerson(t *testing.T) {
	const comedy = 500
	seen := seenSet{1: true, 2: true, 3: true}
	place := func(t *testing.T, cfg Config, arrange func(*moodCatalog, *rowsSignal, *fakePeople, seenSet)) (int, []Scored) {
		t.Helper()
		cat, rated, src := goslingWorld()
		mine := seenSet{}
		for id := range seen {
			mine[id] = true
		}
		arrange(&cat, &rated, src, mine)
		out, err := NewOrchestrator(cat, rated, mine, cfg).WithTier1(NewTier1(cfg)).WithPeople(src).
			Feed(context.Background(), uuid.New(), FeedMovies, 20, 0)
		if err != nil {
			t.Fatal(err)
		}
		for i, s := range out {
			if s.MediaID <= 3 {
				t.Errorf("the feed holds %d, which they have seen", s.MediaID)
			}
			if s.MediaID == gosling {
				t.Error("the feed recommends a person")
			}
			if s.MediaID == comedy {
				return i, out
			}
		}
		return -1, out
	}
	on := DefaultConfig()
	on.CastWeight = 0.8
	off := DefaultConfig()
	favorite := func(_ *moodCatalog, rated *rowsSignal, src *fakePeople, _ seenSet) {
		*rated = (*rated)[:1] // too few titles to recur in
		src.favorites = []int{gosling}
	}
	asIs := func(*moodCatalog, *rowsSignal, *fakePeople, seenSet) {}

	tests := []struct {
		name    string
		cfg     Config
		arrange func(*moodCatalog, *rowsSignal, *fakePeople, seenSet)
		found   bool
	}{
		{"he recurs in what they liked", on, asIs, true},
		{"he is a favorite", on, favorite, true},
		{"off by default", off, favorite, false},
		{"one liked title is not enough", on, func(_ *moodCatalog, rated *rowsSignal, _ *fakePeople, _ seenSet) {
			*rated = (*rated)[:1]
		}, false},
		{"they have seen it", on, func(_ *moodCatalog, _ *rowsSignal, _ *fakePeople, seen seenSet) {
			seen[comedy] = true
		}, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			at, out := place(t, tt.cfg, tt.arrange)
			if (at >= 0) != tt.found {
				t.Fatalf("his comedy is at %d, want it found: %v", at, tt.found)
			}
			if !tt.found {
				return
			}
			if at >= 10 {
				t.Errorf("his comedy is at place %d, want the first 10", at+1)
			}
			want := Reason{Kind: PersonKind, ID: gosling, Name: "Ryan Gosling"}
			if !slices.Contains(out[at].Reasons, want) {
				t.Errorf("reasons = %+v, want %+v", out[at].Reasons, want)
			}
		})
	}
}

// At weight 0 a wired people source is never read and the feed is the one a
// recommender without it makes.
func TestFeed_WeightZeroIsTheFeedWithoutPeople(t *testing.T) {
	cat, rated, src := goslingWorld()
	src.favorites = []int{gosling}
	cfg := DefaultConfig()
	if cfg.CastWeight != 0 {
		t.Fatalf("CastWeight defaults to %v, want 0", cfg.CastWeight)
	}
	feed := func(o *Orchestrator) []Scored {
		t.Helper()
		out, err := o.WithTier1(NewTier1(cfg)).Feed(context.Background(), uuid.New(), FeedAll, 50, 0)
		if err != nil {
			t.Fatal(err)
		}
		return out
	}
	without := feed(NewOrchestrator(cat, rated, stubSeen{}, cfg))
	with := feed(NewOrchestrator(cat, rated, stubSeen{}, cfg).WithPeople(src))
	if len(without) == 0 || !reflect.DeepEqual(with, without) {
		t.Error("the feed at weight 0 differs from the feed without people")
	}
	if n := src.reads.Load(); n != 0 {
		t.Errorf("people were read %d times at weight 0", n)
	}
}

// Seasons roll up to their series, so a long show does not make its whole
// cast liked.
func TestFeed_SeasonsOfOneSeriesAreOneTitle(t *testing.T) {
	const series, film = 1000, 500
	src := &fakePeople{
		credits: []TitlePerson{{series, gosling, 0}},
		titles:  map[string][]PersonTitle{"movie": {{gosling, "Ryan Gosling", film, 800, 2}}},
	}
	cat := moodCatalog{
		films: []Candidate{pick(2000, "movie", []int{18}, nil)},
		history: map[int]*MediaFeatures{
			series: pick(series, "tv", []int{18}, nil).Features,
			film:   pick(film, "movie", []int{35}, nil).Features,
		},
	}
	cfg := DefaultConfig()
	cfg.CastWeight, cfg.CastMinTitles = 0.8, 2
	out, err := NewOrchestrator(cat, rowsSignal(ratedSeasons(4, 95, true)), stubSeen{}, cfg).
		WithTier1(NewTier1(cfg)).WithPeople(src).Feed(context.Background(), uuid.New(), FeedAll, 20, 0)
	if err != nil {
		t.Fatal(err)
	}
	if src.reads.Load() == 0 || len(out) == 0 {
		t.Fatal("the people term did not run")
	}
	if slices.Contains(idsOf(out), film) {
		t.Error("four seasons of one series made its actor liked")
	}
}

// A liked person's title still has to fit the mood.
func TestMoodFeed_KeepsPersonTitlesInTheMood(t *testing.T) {
	const comedy, horror = 500, 501
	cat, rated, src := goslingWorld()
	cat.history[horror] = pick(horror, "movie", []int{27}, []int{78}).Features
	src.titles["movie"] = append(src.titles["movie"], PersonTitle{gosling, "Ryan Gosling", horror, 700, 5})
	cfg := DefaultConfig()
	cfg.CastWeight = 0.8
	out, err := NewOrchestrator(cat, rated, stubSeen{}, cfg).WithTier1(NewTier1(cfg)).WithPeople(src).
		MoodFeed(context.Background(), uuid.New(), FeedMovies, MoodLight, 10, 0)
	if err != nil {
		t.Fatal(err)
	}
	if ids := idsOf(out); !slices.Contains(ids, comedy) || slices.Contains(ids, horror) {
		t.Errorf("light feed = %v, want his comedy %d and not his horror %d", ids, comedy, horror)
	}
}
