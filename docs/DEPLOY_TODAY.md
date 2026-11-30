# NAFASAT — Production Deployment & Launch Runbook

**Target Firebase Project:** `gen-lang-client-0377346088`  
**Named Firestore Database ID:** `ai-studio-nafasatluxuryeco-87ef4751-3fbe-4f86-a3ab-55e46bbb8975`  
**Firebase Storage Bucket:** `gen-lang-client-0377346088.firebasestorage.app`  
**Auth Domain:** `gen-lang-client-0377346088.firebaseapp.com`  
**Official Administrator Email:** `gaugehouse1998@gmail.com`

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
4. **Blaze (Pay-as-you-go) Billing Plan** on Firebase project `gen-lang-client-0377346088` for Cloud Functions v2 (`placeOrder`, `setOrderStatus`, `cancelOrder`, `moderateReview`).

---

## 2. Exact Deployment & Admin Migration Commands

Run from the repository root in your authenticated Google Cloud Shell (never grant Firebase Auth Admin IAM to AI Studio sandbox service accounts):

### A. Install & Build Cloud Functions
```bash
npm install --prefix functions
npm run functions:build
```

### B. Deploy Firestore Rules, Firestore Indexes, Storage Rules & Cloud Functions
```bash
firebase deploy --only firestore:rules,firestore:indexes,storage,functions
```

> **Note:** `firebase.json` targets the named Firestore database `ai-studio-nafasatluxuryeco-87ef4751-3fbe-4f86-a3ab-55e46bbb8975`. Do not rename or switch the client/functions config to `(default)`.

### C. Grant `gaugehouse1998@gmail.com` Admin Claim & Revoke Previous Admin Claim
1. Ensure **Email/Password** is enabled in **Firebase Console -> Authentication -> Sign-in method**.
2. Preview without writing (`--dry-run`), execute the migration, and verify live Firebase claims (`--verify`):
   ```bash
   node scripts/grant-admin-claim.mjs --email gaugehouse1998@gmail.com --revoke-email <previous-admin-email> --dry-run
   node scripts/grant-admin-claim.mjs --email gaugehouse1998@gmail.com --revoke-email <previous-admin-email>
   node scripts/grant-admin-claim.mjs --email gaugehouse1998@gmail.com --revoke-email <previous-admin-email> --verify
   ```
3. In the app, sign into the **Admin Portal** as `gaugehouse1998@gmail.com` (or click **Refresh Admin Verification** if already signed in) to force an ID-token refresh.

### D. Authorize Your GitHub Pages Domain in Firebase Authentication
1. Open **Firebase Console -> Authentication -> Settings -> Authorized domains**.
2. Add your GitHub Pages domain (`<your-github-username>.github.io` and any custom domain).

---

## 3. Deploy Storefront to GitHub Pages

1. Commit and push to `main`:
   ```bash
   git push origin main
   ```
2. In GitHub: open **Settings -> Pages -> Build and deployment -> Source** and select **GitHub Actions**.
3. Wait for `.github/workflows/deploy.yml` to finish (`npm ci`, `npm --prefix functions ci`, `npm run lint`, `npm run functions:build`, `npm test`, `npm run build`, and `./dist` Pages deployment).

---

## 4. Post-Launch Verification Checklist

1. Open the live GitHub Pages URL and confirm zero console errors (`./assets/...` loads cleanly).
2. Sign into **Admin Portal** as `gaugehouse1998@gmail.com` and verify:
   - Dashboard loads and **Security -> Update Administrator Password** re-authenticates and rotates password cleanly.
   - Sign out clears admin state and returns to the restricted login view.
3. Sign in with the previous account or a normal customer account and verify:
   - Customer shopping, wishlist, pending reviews, and `placeOrder` checkout work normally.
   - Admin Portal rejects login (`Access Denied`) and Firestore/Storage rules block privileged writes.
