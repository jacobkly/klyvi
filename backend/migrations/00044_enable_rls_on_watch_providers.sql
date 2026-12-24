-- +goose Up
-- +goose StatementBegin
-- 00042 made watch_providers without turning RLS on, so only the
-- default-privilege revoke from 00021 kept the anon key out of it. Same
-- deny-by-default posture as every other table: RLS on with no policies.
-- Never add FORCE, see 00021.
ALTER TABLE public.watch_providers ENABLE ROW LEVEL SECURITY;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
ALTER TABLE public.watch_providers DISABLE ROW LEVEL SECURITY;
-- +goose StatementEnd
