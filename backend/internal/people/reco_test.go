package people_test

import (
	"context"
	"slices"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"

	"klyvi-api/internal/people"
	"klyvi-api/internal/reco"
)

var _ reco.PeopleSource = (*people.Repository)(nil)

// indexTitle caches one synthetic film or series the feed can hold and returns
// its media id. The cleanup drops the index row, setupDB's the title.
func indexTitle(t *testing.T, dbh *sqlx.DB, mediaType string, id, votes int, credits, createdBy string) int {
	t.Helper()
	ctx := context.Background()
	t.Cleanup(func() {
		_, _ = dbh.Exec(`delete from media_index where id = $1 and media_type = $2`, id, mediaType)
	})
	var err error
	if mediaType == "tv" {
		_, err = dbh.ExecContext(ctx, `insert into tv_series (tv_id, name, vote_count, credits, created_by)
			values ($1, 'A series', $2, $3::jsonb, $4::jsonb)`, id, votes, credits, createdBy)
	} else {
		_, err = dbh.ExecContext(ctx, `insert into movies (movie_id, title, vote_count, credits)
			values ($1, 'A film', $2, $3::jsonb)`, id, votes, credits)
	}
	if err != nil {
		t.Fatalf("insert %s %d: %v", mediaType, id, err)
	}
	var mediaID int
	if err := dbh.GetContext(ctx, &mediaID, `
		insert into media_index (id, media_type) values ($1, $2) returning media_id`, id, mediaType); err != nil {
		t.Fatalf("index %s %d: %v", mediaType, id, err)
	}
	return mediaID
}

func TestRepository_TitlesByPeople(t *testing.T) {
	dbh := setupDB(t)
	repo := people.NewRepository(dbh)
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	const lead = `{"cast":[{"id":990045001,"name":"Test Person","character":"Hero","order":0}]}`
	popular := indexTitle(t, dbh, "movie", testMovie, 900, lead, "")
	crew := indexTitle(t, dbh, "movie", testMovie+1, 500, `{"cast":[],"crew":[{"id":990045001,"name":"Test Person","job":"Director"}]}`, "")
	quiet := indexTitle(t, dbh, "movie", testMovie+2, 30, lead, "")
	indexTitle(t, dbh, "movie", testMovie+3, 24, lead, "")                                                                                     // under the vote floor
	indexTitle(t, dbh, "movie", testMovie+4, 950, `{"cast":[{"id":990045001,"name":"Test Person","character":"Self - Guest","order":0}]}`, "") // a talk show
	indexTitle(t, dbh, "movie", testMovie+5, 990, `{"cast":[{"id":990045002,"name":"Other","character":"Y","order":0}]}`, "")
	created := indexTitle(t, dbh, "tv", testSeries, 400, `{"cast":[],"crew":[]}`, `[{"id":990045001,"name":"Test Person"}]`)

	tests := []struct {
		name      string
		mediaType string
		seen      []int
		perPerson int
		want      []int
	}{
		{"films, most voted first", "movie", nil, 10, []int{popular, crew, quiet}},
		{"seen films leave room for others", "movie", []int{popular}, 2, []int{crew}}, // the talk show takes the other place
		{"at most so many", "movie", nil, 2, []int{popular}},
		{"series they created", "tv", nil, 10, []int{created}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := repo.TitlesByPeople(ctx, tt.mediaType, []int{testPerson}, tt.seen, 25, tt.perPerson)
			if err != nil {
				t.Fatal(err)
			}
			var ids []int
			for _, g := range got {
				ids = append(ids, g.MediaID)
				if g.PersonID != testPerson || g.Name != "Test Person" || g.Votes < 25 {
					t.Errorf("title = %+v, want the person's id and name", g)
				}
				if tt.mediaType == "movie" && g.Total != 4 {
					t.Errorf("total = %d, want the 4 films above the floor", g.Total)
				}
			}
			if !slices.Equal(ids, tt.want) {
				t.Errorf("titles = %v, want %v", ids, tt.want)
			}
		})
	}
	if got, err := repo.TitlesByPeople(ctx, "movie", nil, nil, 25, 10); err != nil || len(got) != 0 {
		t.Errorf("nobody has titles %v, %v", got, err)
	}
}

func TestRepository_TitlePeople(t *testing.T) {
	dbh := setupDB(t)
	repo := people.NewRepository(dbh)
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	film := indexTitle(t, dbh, "movie", testMovie, 900, `{
		"cast":[{"id":11,"name":"Lead","character":"A","order":0},{"id":12,"name":"Third","character":"B","order":2},
			{"id":13,"name":"Too deep","character":"C","order":5},{"id":14,"name":"Host","character":"Himself","order":1}],
		"crew":[{"id":12,"name":"Third","job":"Director"},{"id":15,"name":"Grip","job":"Key Grip"}]}`, "")
	series := indexTitle(t, dbh, "tv", testSeries, 900, `{"cast":[{"id":11,"name":"Lead","character":"A","order":1}],"crew":[]}`, `[{"id":16,"name":"Creator"}]`)
	odd := indexTitle(t, dbh, "movie", testMovie+1, 900, `{"cast":{"id":11},"crew":[{"id":"x","job":"Director"},7]}`, "")

	got, err := repo.TitlePeople(ctx, []int{film, series, odd}, 5, []string{"Director"})
	if err != nil {
		t.Fatal(err)
	}
	want := []reco.TitlePerson{
		{MediaID: film, PersonID: 11}, {MediaID: film, PersonID: 12}, // directing counts as the lead
		{MediaID: series, PersonID: 11, Billing: 1}, {MediaID: series, PersonID: 16},
	}
	slices.SortFunc(want, func(a, b reco.TitlePerson) int {
		if a.MediaID != b.MediaID {
			return a.MediaID - b.MediaID
		}
		return a.PersonID - b.PersonID
	})
	if !slices.Equal(got, want) {
		t.Errorf("people = %+v, want %+v", got, want)
	}
}

func TestRepository_FavoriteIDs(t *testing.T) {
	dbh := setupDB(t)
	repo := people.NewRepository(dbh)
	ctx := context.Background()
	user := uuid.New()
	t.Cleanup(func() { _, _ = dbh.Exec(`delete from users where id = $1`, user) })
	if _, err := dbh.ExecContext(ctx, `insert into users (id, username) values ($1, $2)`, user, "reco_fav_"+user.String()[:8]); err != nil {
		t.Fatalf("insert user: %v", err)
	}
	if _, err := dbh.ExecContext(ctx, `insert into favorite_people (user_id, person_id, created_at)
		values ($1, $2, now() - interval '1 day'), ($1, $3, now())`, user, testPerson, otherPerson); err != nil {
		t.Fatalf("insert favorites: %v", err)
	}
	got, err := repo.FavoriteIDs(ctx, user)
	if err != nil || !slices.Equal(got, []int{otherPerson, testPerson}) {
		t.Errorf("favorites = %v, %v, want the newest first", got, err)
	}
}
