package reco

import (
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"
)

// Narrow is what Advanced Find adds to a mood: genres a title needs every one
// of, subgenres it needs one of, and a span of release years. The zero Narrow
// narrows nothing.
type Narrow struct {
	Genres    []int    // TMDB film genre ids, all of which a title needs
	Subgenres []string // slugs from subgenreKeywords, one of which a title needs
	From, To  int      // inclusive release years, 0 when open
}

// IsZero reports whether the narrow leaves the feed as it is.
func (n Narrow) IsZero() bool {
	return len(n.Genres) == 0 && len(n.Subgenres) == 0 && n.From == 0 && n.To == 0
}

// Bounds on what a narrow may ask for. Every genre must match, so a fourth
// one almost never leaves a title.
const (
	maxNarrowGenres = 3
	minNarrowYear   = 1870
	maxNarrowYear   = 2100
)

// filmGenres is TMDB's film genre list. A narrow names genres in this space,
// which series genres are read into (see CanonicalTVGenres).
var filmGenres = []int{
	28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 10770, 53, 10752, 37,
}

// subgenreKeywords maps each subgenre to the TMDB keywords that mark it, most
// used first. The ids were picked by hand from the cached catalog, by name and
// by how many titles carry them, so a subgenre is a plain keyword match with
// no model behind it. The web client groups them under their genres, shown in
// the comments, and holds only the labels.
var subgenreKeywords = map[string][]int{
	// Action
	"martial-arts": {779, 780},            // martial arts, kung fu
	"superhero":    {9715},                // superhero
	"disaster":     {10617, 189411, 5096}, // disaster, disaster movie, natural disaster
	// Adventure
	"road-trip":     {7312, 167043}, // road trip, road movie
	"survival":      {10349},        // survival
	"treasure-hunt": {6956},         // treasure hunt
	// Animation
	"stop-motion": {10121},  // stop motion
	"anime":       {210024}, // anime
	// Comedy
	"satire":          {8201, 169086}, // satire, political satire
	"dark-comedy":     {10123},        // dark comedy
	"romantic-comedy": {9799},         // romcom
	"parody":          {9755},         // parody
	"mockumentary":    {11800},        // mockumentary
	"teen-comedy":     {155722},       // teen comedy
	// Crime
	"heist":         {10051, 15363},                 // heist, bank robbery
	"neo-noir":      {207268, 9807},                 // neo-noir, film noir
	"gangster":      {3149, 10391, 10291},           // gangster, mafia, organized crime
	"courtroom":     {33519, 214780, 222517, 11038}, // courtroom, courtroom drama, legal drama, trial
	"serial-killer": {10714},                        // serial killer
	// Documentary
	"true-crime":        {33722},                // true crime
	"nature":            {221355, 18330, 9902},  // nature documentary, nature, wildlife
	"music-documentary": {246377, 156205, 6029}, // music documentary, concert film, concert
	// Drama
	"coming-of-age": {10683},        // coming of age
	"biography":     {5565, 360939}, // biography, biopic
	"sports":        {6075, 333328}, // sports, sport
	// Fantasy
	"fairy-tale":        {3205},           // fairy tale
	"sword-and-sorcery": {234213, 211227}, // sword and sorcery, high fantasy
	// History
	"period-piece": {15060, 192772, 286194}, // period drama, historical drama, period piece
	// Horror
	"slasher":       {12339},  // slasher
	"haunted-house": {3358},   // haunted house
	"zombie":        {12377},  // zombie
	"vampire":       {3133},   // vampire
	"werewolf":      {12564},  // werewolf
	"found-footage": {163053}, // found footage
	"folk-horror":   {209568}, // folk horror
	// Music
	"musical": {4344}, // musical
	// Mystery
	"whodunit":  {12570, 207046}, // whodunit, murder mystery
	"detective": {703, 155790},   // detective, private detective
	// Science Fiction
	"time-travel":    {4379},               // time travel
	"space":          {9882, 3801, 252634}, // space, space travel, outer space
	"cyberpunk":      {12190},              // cyberpunk
	"dystopia":       {4565, 4458},         // dystopia, post-apocalyptic future
	"alien-invasion": {14909},              // alien invasion
	// Thriller
	"psychological-thriller": {12565},     // psychological thriller
	"revenge":                {9748},      // revenge
	"conspiracy":             {10410},     // conspiracy
	"spy":                    {470, 5265}, // spy, espionage
	"erotic-thriller":        {207767},    // erotic thriller
	// Western
	"spaghetti-western": {156212}, // spaghetti western
}

// keywordIDs is every keyword the narrow's subgenres read, each once.
func (n Narrow) keywordIDs() []int {
	var out []int
	for _, s := range n.Subgenres {
		for _, id := range subgenreKeywords[s] {
			if !slices.Contains(out, id) {
				out = append(out, id)
			}
		}
	}
	return out
}

// ParseNarrow reads the ?genres=, ?subgenres=, ?from= and ?to= values of a
// feed request. Lists are comma separated, and a repeat counts once. Every
// value must be one the feed knows, so a typo is an error, not an empty feed.
func ParseNarrow(genres, subgenres, from, to string) (Narrow, error) {
	var n Narrow
	for _, s := range splitList(genres) {
		id, err := strconv.Atoi(s)
		if err != nil || !slices.Contains(filmGenres, id) {
			return Narrow{}, errors.New("genres must be TMDB film genre ids, separated by commas")
		}
		if !slices.Contains(n.Genres, id) {
			n.Genres = append(n.Genres, id)
		}
	}
	if len(n.Genres) > maxNarrowGenres {
		return Narrow{}, fmt.Errorf("genres takes at most %d", maxNarrowGenres)
	}
	for _, s := range splitList(subgenres) {
		if _, ok := subgenreKeywords[s]; !ok {
			return Narrow{}, fmt.Errorf("unknown subgenre %q", s)
		}
		if !slices.Contains(n.Subgenres, s) {
			n.Subgenres = append(n.Subgenres, s)
		}
	}
	var err error
	if n.From, err = parseYear(from); err != nil {
		return Narrow{}, err
	}
	if n.To, err = parseYear(to); err != nil {
		return Narrow{}, err
	}
	if n.From > 0 && n.To > 0 && n.From > n.To {
		return Narrow{}, errors.New("from must not be after to")
	}
	return n, nil
}

func splitList(s string) []string {
	var out []string
	for _, p := range strings.Split(s, ",") {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}

// parseYear reads an optional year, 0 when empty.
func parseYear(s string) (int, error) {
	if s == "" {
		return 0, nil
	}
	y, err := strconv.Atoi(s)
	if err != nil || y < minNarrowYear || y > maxNarrowYear {
		return 0, fmt.Errorf("from and to must be years from %d to %d", minNarrowYear, maxNarrowYear)
	}
	return y, nil
}

// ruleFor is a mood's rule with a narrow laid over it. narrowed reports
// whether the feed is narrowed at all, by the mood or the narrow. A span of
// years only tightens the mood's own: old with a later end stays before 2000.
func ruleFor(m Mood, n Narrow) (r moodRule, narrowed bool) {
	r, narrowed = moodRules[m]
	if n.IsZero() {
		return r, narrowed
	}
	r.allGenres = n.Genres
	r.anyKeywords = n.keywordIDs()
	if n.From > 0 {
		r.fromYear = max(r.fromYear, n.From)
	}
	if n.To > 0 && (r.beforeYear == 0 || n.To+1 < r.beforeYear) {
		r.beforeYear = n.To + 1
	}
	return r, true
}
