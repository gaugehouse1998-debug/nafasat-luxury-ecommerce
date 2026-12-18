# Nafasat API Worker

This Worker is the secure server-side API for Nafasat order and review mutations. It is isolated from the storefront's Vite/Bun build.

## Cloudflare Workers Builds

Use these settings:

- Repository: `gaugehouse1998-debug/nafasat-luxury-ecommerce`
- Branch: `main`
- Root directory: `/workers/nafasat-api`
- Build command: leave blank
- Deploy command: `npx wrangler deploy`

## Required Worker configuration

The non-secret variables are stored in `wrangler.toml`:

- `FIREBASE_PROJECT_ID`
- `FIREBASE_DATABASE_ID`
- `ALLOWED_ORIGINS`

Add these two secrets in Cloudflare Worker **Settings → Variables and Secrets**:

1. `FIREBASE_API_KEY` — the Firebase Web API key already used by the public storefront.
2. `FIREBASE_SERVICE_ACCOUNT_JSON` — the complete JSON content of a newly created Google service-account key for this project. Never put this JSON in GitHub, source code, screenshots, or chat.

The service account must have the Google Cloud IAM role **Cloud Datastore User** (`roles/datastore.user`) on the Firebase project. This permits the Worker to access Firestore while all browser-side Firestore rules remain restrictive. Use a dedicated service account for the Worker rather than a broad project Owner/Editor credential.

If the Cloudflare secret is missing or invalid, the Worker returns HTTP 503 for protected database operations; it does not silently fall back to insecure client-side writes.

## Security and key rotation

A service-account JSON private key that has been exposed must be revoked in Google Cloud IAM → Service Accounts → that service account → Keys. Create a fresh key and update the relevant Cloudflare secret. If the exposed key was also used by GitHub Actions for Firebase Hosting deployment, replace the GitHub Actions secret with a newly generated deployment key before revoking the old key, or the next Hosting deployment will fail.

## API endpoints

- `GET /health` — health/configuration status; does not expose secrets.
- `POST /v1/auth/verify` — validates Firebase ID tokens using Firebase Identity Toolkit.
- `POST /v1/orders` — authenticated customer checkout; recalculates prices, stock, coupon, discount and delivery server-side, then atomically decrements stock and creates the order using Firestore commit preconditions.
- `POST /v1/admin/orders/status` — admin-only order status change, stock restoration on cancellation, and activity log.
- `POST /v1/admin/orders/cancel` — admin-only cancellation, stock restoration, and activity log.
- `POST /v1/admin/reviews/moderate` — admin-only review moderation and product rating refresh.

Admin endpoints require a verified Firebase ID token carrying the server-issued `admin: true` custom claim. Customer browser-side order writes remain denied by Firestore rules.
