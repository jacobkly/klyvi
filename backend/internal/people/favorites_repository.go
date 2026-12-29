package people

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"github.com/google/uuid"
)

// ListFavorites returns a user's people, newest first. The name and photo come
// from the people table, or from a title's credits when that copy was pruned.
func (r *Repository) ListFavorites(ctx context.Context, userID uuid.UUID) ([]Favorite, error) {
	rows := []Favorite{}
	err := r.db.SelectContext(ctx, &rows, `
		select f.person_id, f.created_at,
		       coalesce(p.name, c.name, '') as name,
		       case when p.person_id is null then c.profile_path else p.profile_path end as profile_path,
		       p.known_for_department
		  from favorite_people f
		  left join people p on p.person_id = f.person_id and p.updated_at is not null
		  left join lateral (
			select e ->> 'name' as name, nullif(e ->> 'profile_path', '') as profile_path
			  from (
				select credits, null::jsonb as created_by
				  from movies where person_ids @> array[f.person_id] and adult is not true
				union all
				select credits, created_by
				  from tv_series where person_ids @> array[f.person_id] and adult is not true
			  ) credited,
			  lateral (
				select jsonb_path_query(credits, '$.cast[*]')
				union all
				select jsonb_path_query(credits, '$.crew[*]')
				union all
				select jsonb_path_query(created_by, '$[*]')
			  ) entries (e)
			 where p.person_id is null
			   and e ->> 'id' = f.person_id::text and e ->> 'name' <> ''
			 order by (nullif(e ->> 'profile_path', '') is null)
			 limit 1
		  ) c on true
		 where f.user_id = $1 and p.adult is not true
		 order by f.created_at desc, f.person_id`, userID)
	if err != nil {
		return nil, fmt.Errorf("list favorite people: %w", err)
	}
	return rows, nil
}

// AddFavorite marks a person in one statement, so the cap and the write can't
// drift apart. The update on conflict changes nothing. It only makes a repeat
// return its row, which tells it apart from a full list.
func (r *Repository) AddFavorite(ctx context.Context, userID uuid.UUID, personID, limit int) error {
	var id int
	err := r.db.GetContext(ctx, &id, `
		insert into favorite_people (user_id, person_id)
		select $1::uuid, $2::int
		 where (select count(*) from favorite_people where user_id = $1::uuid) < $3::int
		    or exists (select 1 from favorite_people where user_id = $1::uuid and person_id = $2::int)
		on conflict (user_id, person_id) do update set person_id = excluded.person_id
		returning person_id`, userID, personID, limit)
	if errors.Is(err, sql.ErrNoRows) {
		return ErrFull
	}
	if err != nil {
		return fmt.Errorf("add favorite person: %w", err)
	}
	return nil
}

// RemoveFavorite unmarks a person.
func (r *Repository) RemoveFavorite(ctx context.Context, userID uuid.UUID, personID int) error {
	if _, err := r.db.ExecContext(ctx,
		`delete from favorite_people where user_id = $1 and person_id = $2`, userID, personID); err != nil {
		return fmt.Errorf("remove favorite person: %w", err)
	}
	return nil
}
