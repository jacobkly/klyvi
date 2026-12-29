package people

import (
	"context"
	"fmt"

	"github.com/google/uuid"

	"klyvi-api/internal/reco"
)

// notSelf is asSelf in SQL over one cast entry c: the character is a part, not
// the person as themselves.
const notSelf = `btrim(coalesce(c ->> 'character', '')) !~* '^(self|himself|herself|themselves)'`

// jsonArray is a JSONB value's elements, none when it is not an array.
func jsonArray(expr string) string {
	return `jsonb_array_elements(case when jsonb_typeof(` + expr + `) = 'array' then ` + expr + ` else '[]'::jsonb end)`
}

// FavoriteIDs satisfies reco.PeopleSource with the people a user marked,
// newest first.
func (r *Repository) FavoriteIDs(ctx context.Context, userID uuid.UUID) ([]int, error) {
	var ids []int
	if err := r.db.SelectContext(ctx, &ids, `
		select person_id from favorite_people
		 where user_id = $1
		 order by created_at desc, person_id`, userID); err != nil {
		return nil, fmt.Errorf("favorite person ids: %w", err)
	}
	return ids, nil
}

// TitlePeople satisfies reco.PeopleSource with the top-billed cast and the
// crew in the given jobs of some films and series, and the series' creators.
func (r *Repository) TitlePeople(ctx context.Context, mediaIDs []int, castTop int, jobs []string) ([]reco.TitlePerson, error) {
	if len(mediaIDs) == 0 {
		return nil, nil
	}
	var rows []struct {
		MediaID  int `db:"media_id"`
		PersonID int `db:"person_id"`
		Billing  int `db:"billing"`
	}
	if err := r.db.SelectContext(ctx, &rows, `
		with titles as (
			select mi.media_id, m.credits, null::jsonb as created_by
			  from media_index mi join movies m on m.movie_id = mi.id
			 where mi.media_type = 'movie' and mi.media_id = any($1)
			union all
			select mi.media_id, s.credits, s.created_by
			  from media_index mi join tv_series s on s.tv_id = mi.id
			 where mi.media_type = 'tv' and mi.media_id = any($1)
		)
		select t.media_id, p.person_id, min(p.billing) as billing
		  from titles t
		 cross join lateral (
			select (c ->> 'id')::int as person_id, (c ->> 'order')::int as billing
			  from `+jsonArray(`t.credits -> 'cast'`)+` c
			 where jsonb_typeof(c -> 'id') = 'number' and jsonb_typeof(c -> 'order') = 'number'
			   and (c ->> 'order')::int < $2 and `+notSelf+`
			union all
			select (c ->> 'id')::int, 0
			  from `+jsonArray(`t.credits -> 'crew'`)+` c
			 where jsonb_typeof(c -> 'id') = 'number' and c ->> 'job' = any($3)
			union all
			select (c ->> 'id')::int, 0
			  from `+jsonArray(`t.created_by`)+` c
			 where jsonb_typeof(c -> 'id') = 'number'
		 ) p
		 group by t.media_id, p.person_id
		 order by t.media_id, p.person_id`, mediaIDs, castTop, jobs); err != nil {
		return nil, fmt.Errorf("title people: %w", err)
	}
	out := make([]reco.TitlePerson, len(rows))
	for i, row := range rows {
		out[i] = reco.TitlePerson{MediaID: row.MediaID, PersonID: row.PersonID, Billing: row.Billing}
	}
	return out, nil
}

// TitlesByPeople satisfies reco.PeopleSource with each person's most voted
// unseen films or series, whatever their role, except where they only appear
// as themselves. The vote floor and the media_index join are the ones every
// feed candidate passes. The names come from the titles' own credits, which
// are opened only for the titles kept, since that is the slow part.
func (r *Repository) TitlesByPeople(ctx context.Context, mediaType string, personIDs, seen []int, minVotes, perPerson int) ([]reco.PersonTitle, error) {
	if len(personIDs) == 0 {
		return nil, nil
	}
	table, id, createdBy := "movies", "movie_id", "null::jsonb"
	if mediaType == "tv" {
		table, id, createdBy = "tv_series", "tv_id", "t.created_by"
	}
	var rows []struct {
		PersonID int    `db:"person_id"`
		Name     string `db:"name"`
		MediaID  int    `db:"media_id"`
		Votes    int    `db:"votes"`
		Total    int    `db:"total"`
	}
	if err := r.db.SelectContext(ctx, &rows, `
		select p.person_id, part.name, w.media_id, w.votes, w.total
		  from unnest($1::int[]) p (person_id)
		 cross join lateral (
			select *
			  from (
				select mi.media_id, t.vote_count as votes, t.credits, `+createdBy+` as created_by,
				       count(*) over () as total
				  from `+table+` t
				  join media_index mi on mi.id = t.`+id+` and mi.media_type = $2
				 where t.person_ids @> array[p.person_id] and t.vote_count >= $3
			  ) every_title
			 where media_id <> all($5::int[])
			 order by votes desc, media_id
			 limit $4
		 ) w
		 cross join lateral (
			select coalesce(c ->> 'name', '') as name
			  from (
				select c from `+jsonArray(`w.credits -> 'cast'`)+` c where `+notSelf+`
				union all
				select c from `+jsonArray(`w.credits -> 'crew'`)+` c
				union all
				select c from `+jsonArray(`w.created_by`)+` c
			  ) every_part (c)
			 where c ->> 'id' = p.person_id::text
			 limit 1
		 ) part
		 order by w.votes desc, w.media_id, p.person_id`, personIDs, mediaType, minVotes, perPerson, append([]int{}, seen...)); err != nil {
		return nil, fmt.Errorf("titles by people: %w", err)
	}
	out := make([]reco.PersonTitle, len(rows))
	for i, row := range rows {
		out[i] = reco.PersonTitle{PersonID: row.PersonID, Name: row.Name, MediaID: row.MediaID, Votes: row.Votes, Total: row.Total}
	}
	return out, nil
}
