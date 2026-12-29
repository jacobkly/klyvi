-- +goose Up
-- +goose StatementBegin
-- The people a user marked as a favorite. Only the TMDB id is kept: names and
-- photos come from the people table or a title's credits, which are refreshed
-- on their own schedule. That is also why person_id has no foreign key, since
-- the nightly refresh deletes old people rows.
CREATE TABLE favorite_people (
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    person_id  INTEGER NOT NULL CHECK (person_id > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, person_id)
);

-- Same deny-by-default posture as every other table: RLS on with no policies.
-- Never add FORCE, see 00021.
ALTER TABLE public.favorite_people ENABLE ROW LEVEL SECURITY;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
DROP TABLE favorite_people;
-- +goose StatementEnd
