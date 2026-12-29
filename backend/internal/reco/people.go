package reco

import (
	"cmp"
	"context"
	"fmt"
	"maps"
	"math"
	"slices"

	"github.com/google/uuid"
	"golang.org/x/sync/errgroup"
)

// The people term follows the people a user likes to their other titles. A
// person is never recommended. They only bring their titles into the pool,
// lift them, and give them a reason.
const (
	// PersonKind is the Reason.Kind of a "with Ryan Gosling" reason. Its ID is
	// the TMDB person id and its Name the person's name.
	PersonKind = "person"

	// maxLikedPeople bounds the people one feed follows, favorites first.
	maxLikedPeople = 30

	// titlesPerPerson bounds the unseen titles read for one person in each
	// media type, most voted first. personCap lets no more than this many of
	// them into a feed of maxFeedDepth.
	titlesPerPerson = 20

	// maxPersonTitles bounds the titles people add to the pool.
	maxPersonTitles = 200

	// rarityTitles is how many titles make a person count for half as much.
	rarityTitles = 100.0

	// billingHalf is the billing place, from 0, that counts for half the lead.
	billingHalf = 3.0

	// personCap is how many titles one person's bonus counts for in each
	// stretch of personCapWindow feed places.
	personCap       = 2
	personCapWindow = 20
)

// TitlePerson is one person on one title's credits. Billing is their place in
// the cast from 0, and 0 for a crew member.
type TitlePerson struct {
	MediaID  int
	PersonID int
	Billing  int
}

// PersonTitle is one title a person worked on. Total is how many titles above
// the vote floor they have in its media type.
type PersonTitle struct {
	PersonID int
	Name     string
	MediaID  int
	Votes    int
	Total    int
}

// PeopleSource reads who the user likes and what those people made, from
// stored data only. Appearances as themselves (talk shows, awards nights) are
// left out of both title reads.
type PeopleSource interface {
	// FavoriteIDs are the people the user marked, newest first.
	FavoriteIDs(ctx context.Context, userID uuid.UUID) ([]int, error)
	// TitlePeople are the first castTop billed cast and the crew in the given
	// jobs, with a series' creators, of the given titles.
	TitlePeople(ctx context.Context, mediaIDs []int, castTop int, jobs []string) ([]TitlePerson, error)
	// TitlesByPeople are each person's titles of one media type with at least
	// minVotes votes, the perPerson most voted of those not in seen.
	TitlesByPeople(ctx context.Context, mediaType string, personIDs, seen []int, minVotes, perPerson int) ([]PersonTitle, error)
}

// LikedPerson is someone the user likes. Weight runs from 0 to 1.
type LikedPerson struct {
	ID     int
	Weight float64
}

// LikedPeople are the user's favorites, each at full weight, then the people
// who recur in at least cfg.CastMinTitles liked titles, strongest first. A
// recurring person's weight grows with each title, less for a lower billing
// or a weaker like, and never reaches a favorite's. Liked seasons arrive
// rolled up to their series, so a long show counts once.
func LikedPeople(cfg Config, liked []SignalItem, credits []TitlePerson, favorites []int) []LikedPerson {
	like := make(map[int]float64, len(liked))
	for _, it := range liked {
		like[it.MediaID] = min(it.Weight, 1)
	}
	// A person can act in and direct one title. Their best part counts.
	best := map[int]map[int]float64{}
	for _, c := range credits {
		w := like[c.MediaID] / (1 + float64(c.Billing)/billingHalf)
		if w <= 0 {
			continue
		}
		if best[c.PersonID] == nil {
			best[c.PersonID] = map[int]float64{}
		}
		best[c.PersonID][c.MediaID] = max(best[c.PersonID][c.MediaID], w)
	}

	out := make([]LikedPerson, 0, len(favorites))
	favorite := make(map[int]bool, len(favorites))
	for _, id := range favorites {
		favorite[id] = true
		out = append(out, LikedPerson{ID: id, Weight: 1})
	}
	var recurring []LikedPerson
	for id, titles := range best {
		if favorite[id] || len(titles) < cfg.CastMinTitles {
			continue
		}
		parts := make([]float64, 0, len(titles))
		for _, w := range titles {
			parts = append(parts, w)
		}
		// Sorted, so the sum does not depend on map order.
		slices.Sort(parts)
		var sum float64
		for _, w := range parts {
			sum += w
		}
		recurring = append(recurring, LikedPerson{ID: id, Weight: sum / (sum + 2)})
	}
	slices.SortFunc(recurring, func(a, b LikedPerson) int {
		return cmp.Or(cmp.Compare(b.Weight, a.Weight), cmp.Compare(a.ID, b.ID))
	})
	out = append(out, recurring...)
	return out[:min(len(out), maxLikedPeople)]
}

// PeopleMatches are the liked people behind each of their titles. A nil value
// matches nothing and leaves every score alone.
type PeopleMatches struct {
	names   map[int]string
	weights map[int]float64
	titles  map[int][]int // media id to person ids
	order   []int         // media ids, most voted first
	// brought are the titles in the pool only because of a liked person.
	brought map[int]bool
}

// MatchPeople pairs the liked people with their titles. Someone in very many
// titles weighs less.
func MatchPeople(people []LikedPerson, titles []PersonTitle) *PeopleMatches {
	m := &PeopleMatches{names: map[int]string{}, weights: map[int]float64{}, titles: map[int][]int{}, brought: map[int]bool{}}
	total := map[int]map[int]bool{}
	votes := map[int]int{}
	made := map[int]int{}
	for _, t := range titles {
		if t.Name != "" {
			m.names[t.PersonID] = t.Name
		}
		if total[t.PersonID] == nil {
			total[t.PersonID] = map[int]bool{}
		}
		if !total[t.PersonID][t.MediaID] {
			total[t.PersonID][t.MediaID] = true
			m.titles[t.MediaID] = append(m.titles[t.MediaID], t.PersonID)
		}
		made[t.PersonID] = max(made[t.PersonID], t.Total)
		votes[t.MediaID] = t.Votes
	}
	for _, p := range people {
		m.weights[p.ID] = p.Weight / (1 + float64(made[p.ID])/rarityTitles)
	}
	for id := range m.titles {
		m.order = append(m.order, id)
	}
	slices.SortFunc(m.order, func(a, b int) int {
		return cmp.Or(cmp.Compare(votes[b], votes[a]), cmp.Compare(a, b))
	})
	return m
}

// personLift is what one liked person added to a title's score.
type personLift struct {
	person int
	amount float64
}

// has reports whether a liked person worked on the title.
func (m *PeopleMatches) has(mediaID int) bool {
	return m != nil && len(m.titles[mediaID]) > 0
}

// lift adds the people term to scored titles, names the strongest person as
// each title's first reason, and drops titles that still score nothing.
//
// The bonus is a share of the best score without it, since scores grow with
// the length of a history. It is not divided by the size of a cast. A second
// person adds half their bonus and a third a quarter, so an ensemble does not
// win on numbers. crewW is what the crew term already pooled: someone it
// counts adds only what they are worth beyond it.
//
// A title a person brought into the pool scores by its people alone, up to
// twice their bonus as its own match nears the best. The taste draw had
// already passed it over, so its own score must not put it ahead of the pool.
func (m *PeopleMatches) lift(cfg Config, crewW map[int]float64, scored []Scored) []Scored {
	if m == nil {
		return scored
	}
	top := 0.0
	for _, s := range scored {
		top = max(top, s.Score)
	}
	if top <= 0 {
		top = 1
	}
	out := scored[:0]
	for _, s := range scored {
		brought := m.brought[s.MediaID]
		var bonuses []personLift
		for _, id := range m.titles[s.MediaID] {
			b := cfg.CastWeight * top * m.weights[id]
			if !brought && cfg.CrewWeight != 0 && s.Features != nil && slices.Contains(s.Features.CrewIDs, id) {
				b -= cfg.CrewWeight * crewW[id] / float64(len(s.Features.CrewIDs))
			}
			if b > 0 {
				bonuses = append(bonuses, personLift{id, b})
			}
		}
		slices.SortFunc(bonuses, func(a, b personLift) int {
			return cmp.Or(cmp.Compare(b.amount, a.amount), cmp.Compare(a.person, b.person))
		})
		match := 1.0
		if brought {
			match += min(max(s.Score, 0)/top, 1)
			s.Score = 0
		}
		for i := range bonuses {
			bonuses[i].amount *= match * math.Pow(0.5, float64(i))
			s.Score += bonuses[i].amount
		}
		s.raisedBy = bonuses
		if s.Score <= 0 {
			continue
		}
		if len(bonuses) > 0 && m.names[bonuses[0].person] != "" {
			why := Reason{Kind: PersonKind, ID: bonuses[0].person, Name: m.names[bonuses[0].person]}
			s.Reasons = append([]Reason{why}, s.Reasons[:min(len(s.Reasons), maxReasons-1)]...)
		}
		out = append(out, s)
	}
	return out
}

// LoadPeople works out who the user likes and finds their unseen titles of the
// types cfg's feed holds. It is nil when there is nobody.
func LoadPeople(ctx context.Context, src PeopleSource, liked []SignalItem, favorites []int, seen map[int]bool, cfg Config) (*PeopleMatches, error) {
	mediaIDs := make([]int, len(liked))
	for i, it := range liked {
		mediaIDs[i] = it.MediaID
	}
	credits, err := src.TitlePeople(ctx, mediaIDs, cfg.CastTop, CrewJobs)
	if err != nil {
		return nil, fmt.Errorf("people on liked titles: %w", err)
	}
	people := LikedPeople(cfg, liked, credits, favorites)
	if len(people) == 0 {
		return nil, nil
	}
	ids := make([]int, len(people))
	for i, p := range people {
		ids[i] = p.ID
	}

	seenIDs := slices.Sorted(maps.Keys(seen))

	var films, series []PersonTitle
	g, gctx := errgroup.WithContext(ctx)
	if cfg.TVShare < 1 {
		g.Go(func() (err error) {
			films, err = src.TitlesByPeople(gctx, "movie", ids, seenIDs, cfg.QualityFloorVotes, titlesPerPerson)
			return err
		})
	}
	if cfg.TVShare > 0 {
		g.Go(func() (err error) {
			series, err = src.TitlesByPeople(gctx, "tv", ids, seenIDs, cfg.QualityFloorVotes, titlesPerPerson)
			return err
		})
	}
	if err := g.Wait(); err != nil {
		return nil, fmt.Errorf("titles by liked people: %w", err)
	}
	return MatchPeople(people, slices.Concat(films, series)), nil
}

// AddPersonTitles adds to a pool the liked people's most voted titles that it
// does not hold and the user has not seen.
func AddPersonTitles(ctx context.Context, catalog mediaSource, pool []Candidate, m *PeopleMatches, seen map[int]bool) ([]Candidate, error) {
	if m == nil {
		return pool, nil
	}
	have := make(map[int]bool, len(pool))
	for _, c := range pool {
		have[c.MediaID] = true
	}
	var missing []int
	for _, id := range m.order {
		if len(missing) == maxPersonTitles {
			break
		}
		if !have[id] && !seen[id] {
			missing = append(missing, id)
			m.brought[id] = true
		}
	}
	if len(missing) == 0 {
		return pool, nil
	}
	cands, err := catalog.CandidatesByMediaIDs(ctx, missing)
	if err != nil {
		return nil, fmt.Errorf("person titles: %w", err)
	}
	return append(slices.Clip(pool), cands...), nil
}

// mediaSource looks titles up by media id. Every catalog is one.
type mediaSource interface {
	CandidatesByMediaIDs(ctx context.Context, mediaIDs []int) ([]Candidate, error)
}
