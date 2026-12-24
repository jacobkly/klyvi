-- +goose Up
-- +goose StatementBegin
-- credits_person_ids lists the TMDB ids of everyone in a title's stored
-- credits, and a series' creators, sorted and without repeats. IMMUTABLE so it
-- can back a generated column. It never returns NULL, and an entry whose id is
-- not a plain number is skipped, so an odd payload can't fail a catalog write.
CREATE OR REPLACE FUNCTION credits_person_ids(credits JSONB, created_by JSONB) RETURNS INT[]
    LANGUAGE sql
    IMMUTABLE
    PARALLEL SAFE
AS $$
    SELECT COALESCE(array_agg(DISTINCT (e ->> 'id')::int ORDER BY (e ->> 'id')::int), '{}')
    FROM (
        SELECT jsonb_array_elements(CASE WHEN jsonb_typeof(credits -> 'cast') = 'array'
                                         THEN credits -> 'cast' ELSE '[]'::jsonb END)
        UNION ALL
        SELECT jsonb_array_elements(CASE WHEN jsonb_typeof(credits -> 'crew') = 'array'
                                         THEN credits -> 'crew' ELSE '[]'::jsonb END)
        UNION ALL
        SELECT jsonb_array_elements(CASE WHEN jsonb_typeof(created_by) = 'array'
                                         THEN created_by ELSE '[]'::jsonb END)
    ) people (e)
    WHERE (e ->> 'id') ~ '^[0-9]{1,9}$'
$$;
-- +goose StatementEnd

-- +goose StatementBegin
-- Generated, like genre_ids and keyword_ids (00027), so existing rows fill on
-- ALTER and later writes keep it right. A person page finds its titles with
-- person_ids @> ARRAY[id].
ALTER TABLE movies
    ADD COLUMN person_ids INT[] GENERATED ALWAYS AS (credits_person_ids(credits, NULL)) STORED;
-- +goose StatementEnd

-- +goose StatementBegin
ALTER TABLE tv_series
    ADD COLUMN person_ids INT[] GENERATED ALWAYS AS (credits_person_ids(credits, created_by)) STORED;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE INDEX idx_movies_person_ids ON movies USING gin (person_ids);
-- +goose StatementEnd

-- +goose StatementBegin
CREATE INDEX idx_tv_series_person_ids ON tv_series USING gin (person_ids);
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
DROP INDEX IF EXISTS idx_tv_series_person_ids;
-- +goose StatementEnd

-- +goose StatementBegin
DROP INDEX IF EXISTS idx_movies_person_ids;
-- +goose StatementEnd

-- +goose StatementBegin
ALTER TABLE tv_series DROP COLUMN IF EXISTS person_ids;
-- +goose StatementEnd

-- +goose StatementBegin
ALTER TABLE movies DROP COLUMN IF EXISTS person_ids;
-- +goose StatementEnd

-- +goose StatementBegin
DROP FUNCTION IF EXISTS credits_person_ids(JSONB, JSONB);
-- +goose StatementEnd
