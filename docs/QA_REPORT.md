# NAFASAT — QA & Production Readiness Report

**Project:** NAFASAT Luxury E-Commerce  
**Target Firebase Project:** `gen-lang-client-0377346088`  
**Named Firestore Database:** `ai-studio-nafasatluxuryeco-87ef4751-3fbe-4f86-a3ab-55e46bbb8975`  
**Storage Bucket:** `gen-lang-client-0377346088.firebasestorage.app`  
**Official Administrator Email:** `gaugehouse1998@gmail.com`

---

## 1. Automated Verification Summary

| Check | Command / Tool | Status | Exact Result |
| --- | --- | --- | --- |
| TypeScript Typecheck | `npm run lint` (`tsc --noEmit`) | **PASSED** | 0 errors across `src/`, `tests/`, `scripts/`, and configs |
| Production Frontend Build | `npm run build` (`vite build`) | **PASSED** | Built cleanly to `dist/`; verified relative `./assets/...` paths for GitHub Pages subpath compatibility |
| Cloud Functions Build | `npm run functions:build` (`tsc` in `functions/`) | **PASSED** | Compiled `functions/src` to `functions/lib` with 0 errors |
| Unit & Component UI Tests | `npm test` (`vitest run`) | **PASSED** | **7 test files passed, 34 tests passed** (0 skipped, 0 failed) |
| Firestore Rules Deployment | `deploy_firebase` | **PASSED** | `firestore.rules` deployed to project `gen-lang-client-0377346088` |
| Retired Admin & Password Leak Scan | `grep -rnEi "<retired-email>\|ADMIN_INITIAL_PASSWORD=" src functions/src scripts docs` | **PASSED** | Zero retired-admin references and zero hardcoded passwords/PINs in active code or config |
| Native Popup Audit | `grep -rnE "\b(alert\|confirm\|prompt)\(" src` | **PASSED** | Zero `window.alert`, `window.confirm`, or `window.prompt` calls in `src/` |
| Live Firebase Auth Claim Migration | `node scripts/grant-admin-claim.mjs --email gaugehouse1998@gmail.com` | **BLOCKED (Env IAM)** | Container ADC (`ais-sandbox@ais-asia-east1-c67cf1b20fcd422.iam.gserviceaccount.com` on project `743842357149`) has no Firebase Auth IAM on `gen-lang-client-0377346088`; run from owner's authenticated Google Cloud Shell |
| Firestore & Storage Rules Emulator Suite | `npm run test:rules` (`@firebase/rules-unit-testing`) | **BLOCKED (Env)** | `firebase` CLI present (`/usr/local/bin/firebase`), **Java JRE (`java`) missing** in container; 10 rules tests ready to execute locally |
| Playwright Browser E2E | `npm run test:e2e` (`npx playwright test`) | **BLOCKED (Env)** | Discovered 2 desktop/mobile tests (`1440x900`, `390x844`), failed to launch browser because Chromium headless shell binary is not installed in container |

---

## 2. Detailed Vitest Suite Coverage (`7 files / 34 tests passed`)

### A. `tests/unit/adminProvisioning.test.ts` (5 tests — PASSED)
- Defaults to `gaugehouse1998@gmail.com` and enforces project ID `gen-lang-client-0377346088`.
- Stops safely on missing users (unless `--create-if-missing`), email mismatch, or `--expected-uid` mismatch.
- Grants `admin: true` idempotently on repeated runs without creating duplicate accounts or modifying passwords.
- Supports `--dry-run` (zero writes) and revokes only `admin` from retired accounts while preserving customer claims and Auth user records.
- Verifies live claims in `--verify` mode and outputs Cloud Shell ADC remediation commands on credential/IAM failures.

### B. `tests/unit/authContextAdminIsolation.test.tsx` (4 tests — PASSED)
- Denies admin privileges to normal or revoked accounts even if Firestore `/users/{uid}` has `role: 'admin'`, downgrades stored role to `'customer'`, and blocks `changeAdminPassword`.
- Formats Firebase Auth errors (`auth/invalid-credential`, `auth/user-token-expired`, etc.) cleanly.
- Forces ID-token refresh (`getIdTokenResult(true)`), tracks `onIdTokenChanged` revocation, and signs out cleanly on expired tokens.
- Allows `changeAdminPassword` (`reauthenticateWithCredential` + `updatePassword`) only when verified custom claim `admin === true` is active.

### C. `tests/ui/adminDashboard.test.tsx` (5 tests — PASSED)
- Rejects non-admin accounts on admin login and toggles password visibility cleanly.
- Blocks signed-in normal customer accounts and supports **Refresh Admin Verification** / **Sign Out Session**.
- Clears all admin dashboard UI state and returns to the login gate on **Sign Out Admin**.
- Enforces password-change validation and re-authentication without native `alert`/`confirm`.
- Verifies product image reordering (`imageStoragePaths` sync), in-app delete dialogs, review moderation, subscriber removal, manual courier tracking reference, and non-destructive `Initialize Demo Data`.

### D. `tests/unit/orderLogic.test.ts` (5 tests — PASSED), `tests/unit/cartContext.test.tsx` (3 tests — PASSED), `tests/unit/storeService.test.ts` (5 tests — PASSED), `tests/ui/storefrontFlows.test.tsx` (7 tests — PASSED)
- Full server-side checkout pricing/stock/coupon math, cart state resilience, Storage upload error handling without Base64 fallback, storefront catalog isolation, wishlist sync, account orders, and newsletter subscription.
