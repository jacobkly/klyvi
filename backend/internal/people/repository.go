package people

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/jmoiron/sqlx"
)

// maxStored caps the people table, so a crawl can't fill the database. The
// catalog names about ten times as many. Past the cap a new person is still
// served, only not stored, until the nightly refresh makes room.
const maxStored = 20_000

// Repository stores people and finds their titles.
type Repository struct {
	db *sqlx.DB
}

func NewRepository(db *sqlx.DB) *Repository {
	return &Repository{db: db}
}

// Get returns the stored person, or nil when there is none.
func (r *Repository) Get(ctx context.Context, id int) (*Profile, error) {
	var row struct {
		Profile
		Aliases json.RawMessage `db:"also_known_as"`
	}
	err := r.db.GetContext(ctx, &row, `
		select person_id, name, known_for_department, biography, profile_path,
		       to_char(birthday, 'YYYY-MM-DD') as birthday,
		       to_char(deathday, 'YYYY-MM-DD') as deathday,
		       place_of_birth, imdb_id,
		       case when jsonb_typeof(also_known_as) = 'array' then also_known_as else '[]' end as also_known_as,
		       coalesce(adult, false) as adult, updated_at
		  from people
		 where person_id = $1 and updated_at is not null`, id)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("get person: %w", err)
	}
	p := row.Profile
	if err := json.Unmarshal(row.Aliases, &p.AlsoKnownAs); err != nil {
		return nil, fmt.Errorf("decode other names: %w", err)
	}
	return &p, nil
}

// Put stores a fresh copy, replacing any older one. TMDB's gender is left out,
// since nothing shows it.
func (r *Repository) Put(ctx context.Context, p Profile) error {
	aliases := p.AlsoKnownAs
	if aliases == nil {
		aliases = []string{}
	}
	names, err := json.Marshal(aliases)
	if err != nil {
		return fmt.Errorf("encode other names: %w", err)
	}
	if _, err := r.db.ExecContext(ctx, `
		insert into people (person_id, name, known_for_department, biography,
		                    profile_path, adult, birthday, deathday,
		                    place_of_birth, imdb_id, also_known_as, updated_at)
		select $1::int, $2::text, $3::text, $4::text, $5::text, $6::boolean,
		       $8::text::date, $9::text::date, $10::text, $11::text, $12::text::jsonb, now()
		 where exists (select 1 from people where person_id = $1::int)
		    or (select count(*) from people) < $7::int
		on conflict (person_id) do update set
			name = excluded.name,
			known_for_department = excluded.known_for_department,
			biography = excluded.biography,
			profile_path = excluded.profile_path,
			adult = excluded.adult,
			birthday = excluded.birthday,
			deathday = excluded.deathday,
			place_of_birth = excluded.place_of_birth,
			imdb_id = excluded.imdb_id,
			also_known_as = excluded.also_known_as,
			updated_at = excluded.updated_at`,
		p.ID, p.Name, p.KnownFor, p.Biography, p.ProfilePath, p.Adult, maxStored,
		p.Birthday, p.Deathday, p.PlaceOfBirth, p.IMDbID, string(names)); err != nil {
		return fmt.Errorf("put person: %w", err)
	}
	return nil
}

// Delete removes one person.
func (r *Repository) Delete(ctx context.Context, id int) error {
	if _, err := r.db.ExecContext(ctx, `delete from people where person_id = $1`, id); err != nil {
		return fmt.Errorf("delete person: %w", err)
	}
	return nil
}

// DeleteOlderThan removes copies fetched before cutoff and says how many.
func (r *Repository) DeleteOlderThan(ctx context.Context, cutoff time.Time) (int64, error) {
	res, err := r.db.ExecContext(ctx, `delete from people where updated_at < $1`, cutoff)
	if err != nil {
		return 0, fmt.Errorf("prune people: %w", err)
	}
	return res.RowsAffected()
}

// Titles returns the person's titles, most popular first, and how many there
// are in all. The roles are worked out in the database and only for the rows
// returned, so no title's whole credits leave it: characters first, then crew
// jobs with Director leading, then Creator.
func (r *Repository) Titles(ctx context.Context, id int) ([]Title, int, error) {
	var rows []struct {
		MediaType    string          `db:"media_type"`
		TMDBID       int             `db:"tmdb_id"`
		Title        string          `db:"title"`
		Year         *int            `db:"year"`
		ReleaseDate  *string         `db:"release_date"`
		PosterPath   *string         `db:"poster_path"`
		BackdropPath *string         `db:"backdrop_path"`
		Popularity   float64         `db:"popularity"`
		VoteAverage  float64         `db:"vote_average"`
		VoteCount    int             `db:"vote_count"`
		Roles        json.RawMessage `db:"roles"`
		Total        int             `db:"total"`
	}
	err := r.db.SelectContext(ctx, &rows, `
		with credited as (
			select 'movie' as media_type, movie_id as tmdb_id, title,
			       extract(year from release_date)::int as year,
			       to_char(release_date, 'YYYY-MM-DD') as release_date,
			       nullif(poster_path, '') as poster_path,
			       nullif(backdrop_path, '') as backdrop_path,
			       coalesce(popularity, 0) as popularity,
			       coalesce(vote_average, 0) as vote_average,
			       coalesce(vote_count, 0) as vote_count,
			       credits, null::jsonb as created_by
			  from movies
			 where person_ids @> array[$1::int] and adult is not true and title <> ''
			union all
			select 'tv', tv_id, name,
			       extract(year from first_air_date)::int,
			       to_char(first_air_date, 'YYYY-MM-DD'),
			       nullif(poster_path, ''),
			       nullif(backdrop_path, ''),
			       coalesce(popularity, 0),
			       coalesce(vote_average, 0),
			       coalesce(vote_count, 0),
			       credits, created_by
			  from tv_series
			 where person_ids @> array[$1::int] and adult is not true and name <> ''
		), shown as (
			select *, count(*) over () as total
			  from credited
			 order by popularity desc, media_type, tmdb_id
			 limit $2
		)
		select s.media_type, s.tmdb_id, s.title, s.year, s.release_date, s.poster_path,
		       s.backdrop_path, s.popularity, s.vote_average, s.vote_count, s.total, r.roles
		  from shown s
		 cross join lateral (
			select coalesce(jsonb_agg(jsonb_build_object('part', part, 'name', role) order by part, pos), '[]'::jsonb) as roles
			  from (
				select distinct on (part, role) role, part, pos
				  from (
					select coalesce(btrim(e ->> 'character'), '') as role, 1 as part, pos
					  from jsonb_array_elements(case when jsonb_typeof(s.credits -> 'cast') = 'array'
					         then s.credits -> 'cast' else '[]' end) with ordinality c (e, pos)
					 where e ->> 'id' = $1::int::text
					union all
					select btrim(e ->> 'job'), 2,
					       case when btrim(e ->> 'job') = 'Director' then 0 else pos end
					  from jsonb_array_elements(case when jsonb_typeof(s.credits -> 'crew') = 'array'
					         then s.credits -> 'crew' else '[]' end) with ordinality c (e, pos)
					 where e ->> 'id' = $1::int::text
					union all
					select 'Creator', 3, pos
					  from jsonb_array_elements(case when jsonb_typeof(s.created_by) = 'array'
					         then s.created_by else '[]' end) with ordinality c (e, pos)
					 where e ->> 'id' = $1::int::text
				  ) every_role
				 where role <> '' or part = 1
				 order by part, role, pos
			  ) one_each
		  ) r
		 order by s.popularity desc, s.media_type, s.tmdb_id`, id, MaxTitles)
	if err != nil {
		return nil, 0, fmt.Errorf("list person titles: %w", err)
	}
	titles := make([]Title, len(rows))
	total := 0
	for i, row := range rows {
		t := Title{
			MediaType: row.MediaType, TMDBID: row.TMDBID, Title: row.Title, Year: row.Year,
			ReleaseDate: row.ReleaseDate, PosterPath: row.PosterPath, BackdropPath: row.BackdropPath,
			Popularity: row.Popularity, VoteAverage: row.VoteAverage, VoteCount: row.VoteCount,
		}
		var parts []struct {
			Part int    `json:"part"`
			Name string `json:"name"`
		}
		if err := json.Unmarshal(row.Roles, &parts); err != nil {
			return nil, 0, fmt.Errorf("decode roles: %w", err)
		}
		t.Roles = toRoles(parts)
		titles[i], total = t, row.Total
	}
	return titles, total, nil
}

// toRoles names each part's kind. Part 1 is the cast, the rest is crew. An
// unnamed part only counts when nothing else says the person acted.
func toRoles(parts []struct {
	Part int    `json:"part"`
	Name string `json:"name"`
}) []Role {
	roles := []Role{}
	unnamed := false
	for _, p := range parts {
		name := p.Name
		switch {
		case p.Part != 1:
			roles = append(roles, Role{Kind: jobKind(name), Name: &name})
		case name == "":
			unnamed = true
		default:
			roles = append(roles, Role{Kind: Acting, Name: &name})
		}
	}
	acted := len(roles) > 0 && roles[0].Kind == Acting
	if unnamed && !acted {
		roles = append([]Role{{Kind: Acting}}, roles...)
	}
	return roles
}

// FromCredits reads a person's name and photo off their stored credits, or
// nil when no title names them. A credit with a photo wins.
func (r *Repository) FromCredits(ctx context.Context, id int) (*Profile, error) {
	var p Profile
	err := r.db.GetContext(ctx, &p, `
		with credited as (
			select credits, null::jsonb as created_by
			  from movies where person_ids @> array[$1::int] and adult is not true
			union all
			select credits, created_by
			  from tv_series where person_ids @> array[$1::int] and adult is not true
		)
		select $1::int as person_id, e ->> 'name' as name,
		       nullif(e ->> 'profile_path', '') as profile_path
		  from credited,
		       lateral (
			select jsonb_path_query(credits, '$.cast[*]')
			union all
			select jsonb_path_query(credits, '$.crew[*]')
			union all
			select jsonb_path_query(created_by, '$[*]')
		       ) people (e)
		 where e ->> 'id' = $1::int::text and e ->> 'name' <> ''
		 order by (nullif(e ->> 'profile_path', '') is null)
		 limit 1`, id)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("get person from credits: %w", err)
	}
	return &p, nil
}
