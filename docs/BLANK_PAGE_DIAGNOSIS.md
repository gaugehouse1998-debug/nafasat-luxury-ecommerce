# NAFASAT — Blank White Page Root-Cause Diagnosis

**Target URL Inspected:** `https://gaugehouse1998-debug.github.io/nafasat-luxury-ecommerce/`  
**Repository:** `gaugehouse1998-debug/nafasat-luxury-ecommerce` (branch `main`, HEAD inspected: `67bf1e4`)  
**Inspection Date:** 2026-11-30  

---

## 1. Live Browser & HTTP Evidence

Probed `https://gaugehouse1998-debug.github.io/nafasat-luxury-ecommerce/` in a clean headless Chromium session (`1440x900`) and via `curl -iL`:

- **Initial Document Response:**
  - Request URL: `https://gaugehouse1998-debug.github.io/nafasat-luxury-ecommerce/`
  - HTTP Status: `200 OK`
  - Final URL: `https://gaugehouse1998-debug.github.io/nafasat-luxury-ecommerce/`
  - `content-type`: `text/html; charset=utf-8`
  - `content-length`: `1649` bytes (identical byte size to the raw repository root `/index.html`)
  - Body script tag served: `<script type="module" src="/src/main.tsx"></script>`
- **DOM Render State:**
  - `#root` `innerHTML.length === 0`
  - `document.body.innerText.length === 0` (completely empty page body)
- **Browser Console Error:**
  - `Failed to load resource: the server responded with a status of 404 ()`
- **Network Requests Observed:**
  1. `https://gaugehouse1998-debug.github.io/nafasat-luxury-ecommerce/` — `200`, `text/html; charset=utf-8`
  2. `https://fonts.googleapis.com/css2?family=Cormorant+Garamond:...&family=Plus+Jakarta+Sans:...` — `200`, `text/css; charset=utf-8`
  3. `https://gaugehouse1998-debug.github.io/src/main.tsx` — `404`, `text/html; charset=utf-8` (`FAILED`, `net::ERR_ABORTED`)
  - Direct fetch of `https://gaugehouse1998-debug.github.io/nafasat-luxury-ecommerce/src/main.tsx` returned `200`, `content-type: application/octet-stream` containing raw TypeScript source (`import {createRoot} from 'react-dom/client';`), confirming the raw `main` branch source tree was published directly instead of `dist/`.
  - Zero requests were issued for any compiled `assets/*.js` or `assets/*.css` production bundle.

---

## 2. GitHub Actions & Pages Source Evidence

Inspected `https://api.github.com/repos/gaugehouse1998-debug/nafasat-luxury-ecommerce/actions/runs?per_page=5`:

1. **Workflow Run `46394332503` — `Deploy Nafasat to GitHub Pages` (`event: "push"`, commit `67bf1e4`):**
   - URL: `https://github.com/gaugehouse1998-debug/nafasat-luxury-ecommerce/actions/runs/46394332503`
   - `build` job (`141764367411`) **FAILED** at Step 4: **`Install root dependencies` (`npm ci`)**.
   - Steps 5–10 (Cloud Functions build, `npm run lint`, `npm test`, `npm run build`, `upload-pages-artifact`) and the `deploy` job (`141764456264`) were **skipped**.
   - **Verified `npm ci` failure cause:** `package.json` specified `"esbuild": "^0.25.0"` while `vite@8.3.6` declares `peerOptional esbuild: "^0.27.0 || ^0.28.0"`. Running `npm ci --dry-run` failed with `ERESOLVE` (`Conflicting peer dependency: esbuild@0.28.2`).
2. **Workflow Run `46394806171` — `pages build and deployment` (`event: "dynamic"`, commit `67bf1e4`):**
   - URL: `https://github.com/gaugehouse1998-debug/nafasat-luxury-ecommerce/actions/runs/46394806171`
   - Executed `ghcr.io/actions/jekyll-build-pages:v1.0.13` (`Build with Jekyll`) and deployed the raw repository root.
   - This proves **GitHub Settings → Pages → Build and deployment → Source** was configured as **`Deploy from a branch`** rather than **GitHub Actions**.

---

## 3. Exact Root Causes Confirmed

1. **GitHub Pages Source is set to `Deploy from a branch` (Jekyll), serving raw source instead of `dist/`:** GitHub published the uncompiled root `index.html` containing `<script type="module" src="/src/main.tsx"></script>`. The browser requested `/src/main.tsx` at the domain root (`404 text/html`), so React never mounted.
2. **`.github/workflows/deploy.yml` failed at `npm ci`:** The `esbuild@^0.25.0` vs `vite@8.3.6` `peerOptional` conflict prevented `npm ci` from succeeding in CI; `.github/workflows/deploy.yml` also lacked `actions/configure-pages@v5` and a post-build `dist/index.html` verification guard.
3. **Vite base path configuration:** `vite.config.ts` used `base: './'` instead of the exact project-site base `/nafasat-luxury-ecommerce/` required for GitHub Pages project hosting (while Firebase Hosting serves from `/`).
4. **Resilience gap:** Root `src/main.tsx` lacked a top-level React `ErrorBoundary` and global error logging path for graceful non-blank failure UX if runtime exceptions occur after mount.

---

## 4. Fixes Applied in Codebase

1. **Fixed `package.json` & `package-lock.json`:** Updated `esbuild` to `^0.28.0` and refreshed `package-lock.json` so `npm ci` resolves cleanly without `ERESOLVE` errors; added `build:hosting` (`VITE_BASE_PATH=/ vite build`) for Firebase Hosting.
2. **Updated `vite.config.ts`:** Set default `base` to `'/nafasat-luxury-ecommerce/'` (with `VITE_BASE_PATH` override for Firebase Hosting root builds).
3. **Hardened `.github/workflows/deploy.yml`:** Added `actions/configure-pages@v5` and an artifact verification gate confirming `dist/index.html` exists, has no `/src/main.tsx` reference, and references existing `/nafasat-luxury-ecommerce/assets/*` files before uploading `./dist`.
4. **Added `ErrorBoundary` & Global Diagnostics (`src/main.tsx`, `src/components/common/ErrorBoundary.tsx`, `src/utils/diagnostics.ts`, `src/App.tsx`, `src/firebase.ts`):** Branded Nafasat fallback screen (`"Nafasat is temporarily unavailable"` + Retry/Reload + non-sensitive reference), secret/PII redaction in console logs, non-blocking `testConnection()`, distinct offline/backend-unavailable states, image load fallbacks, and non-transactional preview safeguards when hosted on `*.github.io`.
5. **Added Firebase Hosting config (`firebase.json`):** Configured `"hosting": { "public": "dist", "ignore": [...] }` for the official commercial store on `gen-lang-client-0377346088` without catch-all asset-masking rewrites.
