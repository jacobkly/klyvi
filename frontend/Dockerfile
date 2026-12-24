# syntax=docker/dockerfile:1

# The web app as one small Node server (Next's standalone output). The
# server runs it next to the API (backend/deploy), and the Cloudflare tunnel reaches it over
# the `edge` network as http://klyvi-web:3000. Node 22 matches CI.

# ---------- deps ----------
# Installed in their own layer, so it is cached until the lockfile changes.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---------- build ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Next inlines NEXT_PUBLIC_* into the bundle at build time, and next.config's
# headers() reads the API and Supabase URLs for the CSP then too. So they are
# build args, and setting them on the running container would change nothing.
# None is a secret: the anon key ships in every browser bundle anyway.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_AUTH_PROVIDERS
ENV NEXT_TELEMETRY_DISABLED=1

# lib/env.ts quietly falls back to localhost for a missing API URL, so refuse
# to build without the three the app can't work without. An empty provider
# list is allowed: it just hides the Google and Microsoft buttons.
RUN : "${NEXT_PUBLIC_API_URL:?build arg is required}" \
      "${NEXT_PUBLIC_SUPABASE_URL:?build arg is required}" \
      "${NEXT_PUBLIC_SUPABASE_ANON_KEY:?build arg is required}"

# prebuild writes public/third-party-notices.txt first, so public is copied
# out below only after this.
RUN npm run build

# ---------- run ----------
FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NEXT_TELEMETRY_DISABLED=1

# server.js serves .next/static and public itself once they sit beside it.
# The node user owns .next, because the page and fetch caches are written
# under it at run time.
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public

USER node
# Documents the port only. Compose publishes nothing, the tunnel reaches it
# over the edge network.
EXPOSE 3000
CMD ["node", "server.js"]
