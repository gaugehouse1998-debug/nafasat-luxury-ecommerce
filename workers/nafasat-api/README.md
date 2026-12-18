# Nafasat API Worker

This Worker is intentionally isolated from the Vite storefront build.

## Cloudflare build configuration

Set the Workers Builds root directory to:

`/workers/nafasat-api`

Set Build command to blank (no frontend build is needed).

Set Deploy command to:

`npx wrangler deploy`

Do not connect the root of the repository to this Worker; the root package is the storefront and its Bun lockfile is unrelated to this Worker.

## Runtime configuration

The Worker uses these non-secret variables from `wrangler.toml`:

- `FIREBASE_PROJECT_ID`
- `ALLOWED_ORIGINS`

Set `FIREBASE_API_KEY` as a Worker variable in Cloudflare. This is the Firebase web API key already used by the public storefront; it is not a service-account private key. Do not add service-account credentials to GitHub.

## Endpoints

- `GET /health` — deployment health check.
- `POST /v1/auth/verify` — validates Firebase ID tokens by calling Firebase Identity Toolkit, then confirms UID and returns the verified account and admin custom-claim flag.

The order, inventory and admin mutation endpoints are deliberately not exposed yet. They require a separately configured server credential and transactional Firestore REST implementation; do not enable them by trusting client-supplied prices or decoded JWT claims.
