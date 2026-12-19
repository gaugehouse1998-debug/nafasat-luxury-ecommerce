# NAFASAT — Production Deployment & Launch Runbook

**Target Firebase Project:** `gen-lang-client-0377346088`  
**Named Firestore Database ID:** `ai-studio-nafasatluxuryeco-87ef4751-3fbe-4f86-a3ab-55e46bbb8975`  
**Firebase Storage Bucket:** `gen-lang-client-0377346088.firebasestorage.app`  
**Auth Domain:** `gen-lang-client-0377346088.firebaseapp.com`  
**Official Administrator Email:** `parusahsan1@gmail.com`

---

## Hosting Policy & Architecture Separation

- **Official Commercial Production Storefront → Firebase Hosting (`https://nafasat.web.app`)**  
  Legacy hosting alias remains available at `https://gen-lang-client-0377346088.web.app`.  
  Customer accounts and the storefront run on Firebase Hosting backed by Firebase Auth, Firestore, and Storage. The current frontend sends order creation, admin order-status/cancellation, and review-moderation mutations to the Cloudflare Worker API at `https://nafasat-api.gaugehouse1998.workers.dev`. The `functions/` directory contains a parallel Firebase callable implementation that CI builds, but the current frontend does not call those functions.
- **GitHub Pages (`https://gaugehouse1998-debug.github.io/nafasat-luxury-ecommerce/`) → Non-Transactional Visual Preview Only**  
  Per [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), GitHub Pages must not host live commercial transactions or collect customer credentials/PII. The app automatically enforces **Visual Preview Mode** on `*.github.io` hosts, disabling order placement, patron/admin sign-in, and newsletter collection there.

---

## 1. Prerequisites in Google Cloud Shell / Deployment Machine

1. **Node.js 22+** and `npm`
2. **Firebase CLI**: `npm install -g firebase-tools`
3. **Authenticate as Project Owner**:
   ```bash
   firebase login
   firebase use gen-lang-client-0377346088
   gcloud config set project gen-lang-client-0377346088
   gcloud auth application-default login
   gcloud auth application-default set-quota-project gen-lang-client-0377346088
   ```
4. A **Blaze (Pay-as-you-go) Billing Plan** is needed only if you choose to deploy/use the optional Firebase Cloud Functions implementation. The current storefront mutation path uses the Cloudflare Worker and Firestore REST API.

---

## 2. Backend & Admin Setup Commands (Owner Execution)

Run from the repository root in your authenticated Google Cloud Shell (never grant Firebase Auth Admin IAM to AI Studio sandbox service accounts):

### A. Install & Build Cloud Functions
```bash
npm install --prefix functions
npm run functions:build
```

### B. Deploy Firestore Rules, Firestore Indexes & Storage Rules
```bash
firebase deploy --only firestore:rules,firestore:indexes,storage
```

The current storefront does not call the parallel Firebase callable functions in `functions/`. Deploy them separately only if you intentionally switch the frontend to that backend.

> **Note:** `firebase.json` targets the named Firestore database `ai-studio-nafasatluxuryeco-87ef4751-3fbe-4f86-a3ab-55e46bbb8975`. Do not switch the client or Functions config to `(default)`.

### C. Grant `parusahsan1@gmail.com` Admin Claim & Revoke the Previous Admin Claim (`gaugehouse1998@gmail.com`)
1. Ensure **Email/Password** is enabled in **Firebase Console -> Authentication -> Sign-in method**.
2. Preview without writing (`--dry-run`), apply the claim, and verify (`--verify`):
   ```bash
   node scripts/grant-admin-claim.mjs --email parusahsan1@gmail.com --revoke-email gaugehouse1998@gmail.com --dry-run
   node scripts/grant-admin-claim.mjs --email parusahsan1@gmail.com --revoke-email gaugehouse1998@gmail.com
   node scripts/grant-admin-claim.mjs --email parusahsan1@gmail.com --revoke-email gaugehouse1998@gmail.com --verify
   ```
3. In the production Firebase Hosting app, sign into **Admin Portal** as `parusahsan1@gmail.com` (or click **Refresh Admin Verification** if already signed in) to force an ID-token refresh.

---

## 3. Deploy Official Production Storefront to Firebase Hosting

Firebase Hosting serves the site at the domain root `/`, so build with `VITE_BASE_PATH=/` (provided via `npm run build:hosting`) before running `firebase deploy --only hosting`:

```bash
firebase login
firebase use gen-lang-client-0377346088
npm ci
npm run lint
npm test
VITE_BASE_PATH=/ npm run build
firebase deploy --only hosting
```

> Equivalently, `npm run build:hosting` runs `VITE_BASE_PATH=/ vite build`.

### Authorize Production Hosting Domains in Firebase Authentication
Open **Firebase Console -> Authentication -> Settings -> Authorized domains** and verify `nafasat.web.app`, `gen-lang-client-0377346088.web.app`, `gen-lang-client-0377346088.firebaseapp.com`, and any custom production domain are listed.

### Optional Automated Firebase Hosting CI (Workload Identity Federation / Secrets Only)
Never commit service-account JSON keys, `.env` secrets, or passwords to GitHub. If configuring automated Firebase Hosting deploys later, authenticate via Workload Identity Federation (`google-github-actions/auth`) or encrypted GitHub Actions secrets (`FIREBASE_SERVICE_ACCOUNT_GEN_LANG_CLIENT_0377346088`), never via checked-in files or sandbox accounts.

---

### Automated Firebase Hosting deployment through GitHub Actions

A production-only workflow is available at `.github/workflows/deploy-firebase-hosting.yml`. It type-checks the frontend and Cloud Functions, runs unit/UI, desktop/mobile E2E and Firestore/Storage emulator rules tests, makes a root-path Firebase build, validates the generated assets, and deploys **Hosting only** when the required secret exists. It does not deploy Cloud Functions.

To enable its deployment step:

1. In Google Cloud Console, select project `gen-lang-client-0377346088` and create a dedicated service account named `nafasat-github-hosting-deploy`.
2. Grant that service account the **Firebase Hosting Admin** role (`roles/firebasehosting.admin`) for Hosting deployment.
3. Also grant the same service account **Firebase Authentication Admin** (`roles/firebaseauth.admin`) so the workflow can read the one configured administrator record and set its custom claim. Do not grant Project Owner or Editor for this task.
4. Create a JSON key for that service account and copy the complete JSON contents securely.
5. In GitHub, open this repository's **Settings -> Secrets and variables -> Actions -> New repository secret**.
6. Set the exact secret name to `FIREBASE_SERVICE_ACCOUNT_GEN_LANG_CLIENT_0377346088` and paste the JSON contents as its value. Never commit the JSON key or paste it into source files.
7. Open **Actions -> Build and Deploy Nafasat to Firebase Hosting -> Run workflow**. The workflow tests/builds, attempts the allow-listed admin claim, deploys both Hosting sites, and checks the live homepage and JavaScript bundle.

The admin-claim step only considers the fixed Nafasat admin UID and matching email `parusahsan1@gmail.com`; it grants `admin: true` only after Firebase Auth reports `emailVerified === true`. First verify that mailbox through the Admin Portal verification link. If the workflow logs an insufficient-permission warning, confirm the service account above has `roles/firebaseauth.admin` and rerun the workflow. When the secret is absent, the workflow still verifies the build and tests, then explicitly skips live deployment with a warning. Rotate or delete the service-account key if it is ever exposed.

## 4. Configure & Deploy the Current Cloudflare Worker API

The live storefront calls `https://nafasat-api.gaugehouse1998.workers.dev`. In Cloudflare Workers, use repository `gaugehouse1998-debug/nafasat-luxury-ecommerce`, branch `main`, root directory `/workers/nafasat-api`, no build command, and deploy command `npx wrangler deploy`. Set the `FIREBASE_API_KEY` and `FIREBASE_SERVICE_ACCOUNT_JSON` secrets exactly as documented in `workers/nafasat-api/README.md`; grant the dedicated service account `roles/datastore.user` only. Then verify `/health` returns `ok: true`, `authConfigured: true`, and `firestoreCredentialsConfigured: true`. The GitHub Hosting workflow only syntax-checks the Worker; it does not deploy it.

## 5. Deploy Non-Transactional Visual Preview to GitHub Pages

1. Commit and push changes to `main`:
   ```bash
   git push origin main
   ```
2. In GitHub: open **Settings -> Pages -> Build and deployment -> Source** and select **GitHub Actions** (must not remain on `Deploy from a branch`).
3. Confirm both `build` and `deploy` jobs succeed in `.github/workflows/deploy.yml`, which builds with `base: '/nafasat-luxury-ecommerce/'`, verifies `dist/index.html` references `/nafasat-luxury-ecommerce/assets/*` rather than `/src/main.tsx`, and deploys `./dist`.

---

## 6. Post-Launch Verification Checklist

1. Open the production Firebase Hosting URL (`https://nafasat.web.app`) and confirm zero console errors, `200` responses for `/assets/*.js` and `/assets/*.css`, and full storefront rendering on desktop (`1440x900`) and mobile (`390x844`).
2. Sign into **Admin Portal** on Firebase Hosting as `parusahsan1@gmail.com` and verify:
   - Dashboard loads and **Security -> Update Administrator Password** re-authenticates and rotates password cleanly.
   - Sign out clears admin state and returns to the restricted login view.
3. Verify a normal customer account cannot open Admin Dashboard and that customer wishlist, reviews, and `placeOrder` checkout succeed on Firebase Hosting.
4. Verify the Cloudflare Worker `/health` endpoint and place a real low-value test order using a confirmed payment method; cancel it and verify the stock is restored. Do not treat an HTTP-successful order as proof that a manual transfer was received.
5. Open the GitHub Pages preview URL (`https://gaugehouse1998-debug.github.io/nafasat-luxury-ecommerce/`) and confirm it renders the storefront cleanly in **Visual Preview Mode** without collecting customer credentials, PII, or orders.
