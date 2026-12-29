package people_test

import (
	"context"
	"slices"
	"testing"
	"time"

	"github.com/jmoiron/sqlx"

	"klyvi-api/config"
	"klyvi-api/internal/people"
	"klyvi-api/internal/platform/db"
	"klyvi-api/internal/platform/testenv"
)

// Synthetic ids far above any real one. A person id stays under ten digits,
// the most credits_person_ids reads.
const (
	testPerson  = 990_045_001
	otherPerson = 990_045_002
	testMovie   = 2_100_045_000
	testSeries  = 2_100_045_100
)

func setupDB(t *testing.T) *sqlx.DB {
	t.Helper()
	testenv.Load(t)
	dbConn, err := db.New(*config.NewDB())
	if err != nil {
		t.Skipf("DB unreachable: %v", err)
	}
	t.Cleanup(func() { _ = dbConn.Close() })

	var version int64
	if err := dbConn.Get(&version, `select coalesce(max(version_id), 0) from goose_db_version where is_applied`); err != nil {
		t.Fatalf("read goose version: %v", err)
	}
	if version < 46 {
		t.Skipf("migration 00046 not applied (DB is at %d)", version)
	}
	clean := func() {
		_, _ = dbConn.Exec(`delete from movies where movie_id between $1 and $1 + 99`, testMovie)
		_, _ = dbConn.Exec(`delete from tv_series where tv_id between $1 and $1 + 99`, testSeries)
		_, _ = dbConn.Exec(`delete from people where person_id in ($1, $2)`, testPerson, otherPerson)
	}
	clean()
	t.Cleanup(clean)
	return dbConn
}

func TestRepository_TitlesAndCredits(t *testing.T) {
	dbh := setupDB(t)
	repo := people.NewRepository(dbh)
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	movies := []struct {
		title, credits string
		popularity     float64
		adult          bool
	}{
		{"Both sides", `{"cast":[{"id":990045001,"name":"Test Person","character":"Hero"},{"id":990045001,"name":"Test Person","character":""}],
			"crew":[{"id":990045001,"name":"Test Person","job":"Writer"},{"id":990045001,"name":"Test Person","job":"Director"},{"id":990045001,"name":"Test Person","job":"Writer"},{"id":990045002,"name":"Other","job":"Producer"}]}`, 5, false},
		{"Unnamed part", `{"cast":[{"id":990045001,"name":"Test Person","character":"","profile_path":"/p.jpg"}]}`, 1, false},
		{"Adult", `{"cast":[{"id":990045001,"name":"Test Person","character":"X"}]}`, 99, true},
		{"Someone else", `{"cast":[{"id":990045002,"name":"Other","character":"Y"}]}`, 98, false},
		// Odd payloads must not fail the write or match anyone.
		{"Odd", `{"cast":{"id":990045001},"crew":[{"id":"abc"},{"name":"No id"},{"id":99999999999999},7]}`, 97, false},
	}
	for i, m := range movies {
		if _, err := dbh.ExecContext(ctx, `
			insert into movies (movie_id, title, release_date, popularity, adult, credits, backdrop_path, vote_average, vote_count)
			values ($1, $2, '2010-07-16', $3, $4, $5::jsonb, '/b.jpg', 7.5, 900)`,
			testMovie+i, m.title, m.popularity, m.adult, m.credits); err != nil {
			t.Fatalf("insert %q: %v", m.title, err)
		}
	}
	if _, err := dbh.ExecContext(ctx, `
		insert into tv_series (tv_id, name, popularity, credits, created_by)
		values ($1, 'Their series', 3, '{"cast":[],"crew":[]}', '[{"id":990045001,"name":"Test Person"}]')`,
		testSeries); err != nil {
		t.Fatalf("insert series: %v", err)
	}

	titles, total, err := repo.Titles(ctx, testPerson)
	if err != nil {
		t.Fatalf("Titles: %v", err)
	}
	if total != 3 || len(titles) != 3 {
		t.Fatalf("total %d, titles %+v, want 3", total, titles)
	}
	if m := titles[0]; m.ReleaseDate == nil || *m.ReleaseDate != "2010-07-16" || m.BackdropPath == nil ||
		m.VoteAverage != 7.5 || m.VoteCount != 900 {
		t.Errorf("film details %+v", m)
	}
	want := []struct {
		kind, title string
		year        int
		roles       []string
	}{
		{"movie", "Both sides", 2010, []string{"acting Hero", "directing Director", "writing Writer"}},
		{"tv", "Their series", 0, []string{"writing Creator"}},
		{"movie", "Unnamed part", 2010, []string{"acting ?"}},
	}
	for i, w := range want {
		got := titles[i]
		roles := []string{}
		for _, r := range got.Roles {
			name := "?"
			if r.Name != nil {
				name = *r.Name
			}
			roles = append(roles, r.Kind+" "+name)
		}
		year := 0
		if got.Year != nil {
			year = *got.Year
		}
		if got.MediaType != w.kind || got.Title != w.title || year != w.year ||
			!slices.Equal(roles, w.roles) {
			t.Errorf("title %d is %+v (year %d), want %+v", i, got, year, w)
		}
	}

	credited, err := repo.FromCredits(ctx, testPerson)
	if err != nil || credited == nil {
		t.Fatalf("FromCredits: %+v %v", credited, err)
	}
	if credited.Name != "Test Person" || credited.ProfilePath == nil || *credited.ProfilePath != "/p.jpg" {
		t.Errorf("from credits %+v, want the entry with a photo", credited)
	}
	if none, err := repo.FromCredits(ctx, 990_045_003); err != nil || none != nil {
		t.Errorf("a person nobody names: %+v %v, want nil nil", none, err)
	}
}

func TestRepository_PutGetAndPrune(t *testing.T) {
	dbh := setupDB(t)
	repo := people.NewRepository(dbh)
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	if got, err := repo.Get(ctx, testPerson); err != nil || got != nil {
		t.Fatalf("empty Get: %v %v, want nil nil", got, err)
	}
	for _, name := range []string{"First", "Second"} {
		if err := repo.Put(ctx, people.Profile{ID: testPerson, Name: name, Biography: ptr("Bio"),
			Birthday: ptr("1970-07-30"), PlaceOfBirth: ptr("London"), IMDbID: ptr("nm1"),
			AlsoKnownAs: []string{"Other " + name}}); err != nil {
			t.Fatalf("Put %s: %v", name, err)
		}
	}
	got, err := repo.Get(ctx, testPerson)
	if err != nil || got == nil || got.Name != "Second" || got.KnownFor != nil || *got.Biography != "Bio" ||
		time.Since(got.UpdatedAt) > time.Minute {
		t.Fatalf("Get after Put: %+v %v", got, err)
	}
	if *got.Birthday != "1970-07-30" || got.Deathday != nil || *got.PlaceOfBirth != "London" ||
		*got.IMDbID != "nm1" || !slices.Equal(got.AlsoKnownAs, []string{"Other Second"}) {
		t.Errorf("details after Put: %+v", got)
	}

	if _, err := dbh.ExecContext(ctx, `update people set updated_at = now() - interval '151 days' where person_id = $1`, testPerson); err != nil {
		t.Fatal(err)
	}
	if n, err := repo.DeleteOlderThan(ctx, time.Now().Add(-150*day)); err != nil || n < 1 {
		t.Fatalf("DeleteOlderThan: %d %v", n, err)
	}
	if got, _ := repo.Get(ctx, testPerson); got != nil {
		t.Error("an old copy survived the prune")
	}

	if err := repo.Put(ctx, people.Profile{ID: testPerson, Name: "Again"}); err != nil {
		t.Fatal(err)
	}
	if err := repo.Delete(ctx, testPerson); err != nil {
		t.Fatal(err)
	}
	if got, _ := repo.Get(ctx, testPerson); got != nil {
		t.Error("a deleted person is still there")
	}
}
