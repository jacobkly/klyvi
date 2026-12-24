# Klyvi

Klyvi is a personalized movie and TV discovery app that learns your taste and answers one question well: **what should I watch tonight?**

Live at [klyvi.net](https://klyvi.net). It is free, with no paid tier and no ads.

You track and rate what you watch (films, and TV per season), and every rating sharpens the picks. Klyvi compares the keywords a title shares with what you already like, not just its genre. Each pick explains itself with reason chips like "slow burn" or "class differences".

## What's in this repo

| Folder | What it is | Built with |
|---|---|---|
| [`backend/`](backend/README.md) | The REST API at [api.klyvi.net](https://api.klyvi.net/health). Catalog, tracking, and the recommender. All business logic lives here. | Go, chi, PostgreSQL (Supabase), Docker |
| [`frontend/`](frontend/README.md) | The website at [klyvi.net](https://klyvi.net). A thin client of the API that holds no scoring logic. | Next.js, React, TypeScript, Tailwind CSS |

Each folder has its own README with the design, the setup steps and the tests. An older beta of the website is kept for reference in [`frontend/beta-ui/`](frontend/beta-ui/README.md).

## How it fits together

- The website calls the API over HTTP. It never touches the database.
- Supabase Auth signs people in. The website sends the token with each request, and the API verifies it against the project's public keys.
- Film and TV data comes from [TMDB](https://www.themoviedb.org/). The API caches it in Postgres and refreshes it nightly.

## How it deploys

Pushing to `main` deploys, through one GitHub Actions workflow ([`deploy.yml`](.github/workflows/deploy.yml)).

1. It compares each folder with the commit its published image was built from, and tests the ones that differ. This part runs on every branch.
2. On `main`, a green run builds a Docker image for each changed folder and pushes it to GHCR, as `ghcr.io/jacobkly/klyvi` for the API and `ghcr.io/jacobkly/klyvi-web` for the website. When both changed, the API goes first.
3. Watchtower on the server pulls the new images within a minute. Both containers sit behind a Cloudflare tunnel, so the server publishes no ports.

Every image is also tagged with its commit, so rolling back means pointing the server at an older tag. The compose files are in [`backend/deploy/`](backend/deploy).

## Running it locally

Start the API first, then the website. The steps are in [backend: Getting Started](backend/README.md#getting-started) and [frontend: Local development](frontend/README.md#local-development).

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB.

## License

[MIT](LICENSE)
