# NAFASAT Administrator Account Setup & Security Guide

**Firebase Project ID:** `gen-lang-client-0377346088`  
**Official Nafasat Administrator Email:** `gaugehouse1998@gmail.com`

`gaugehouse1998@gmail.com` is the sole authorized administrator account for NAFASAT. Administrator privileges are enforced server-side via Firebase Authentication Custom Claims (`admin: true`) across:
- `firestore.rules` (`request.auth.token.admin == true`)
- `storage.rules` (`request.auth.token.admin == true`)
- Firebase Cloud Functions (`setOrderStatus`, `cancelOrder`, `moderateReview`)
- Client Auth state (`AuthContext` / `checkIsAdmin` inspecting refreshed `getIdTokenResult().claims.admin === true`)

Setting or resetting a password never grants administrator privileges on its own. There are **no** client-side email allowlists, **no** PIN logins, **no** hardcoded passwords, and **no** public admin bootstrap endpoints.

---

## 1. Enable Email/Password Sign-In in Firebase Console

1. Open **Firebase Console** -> Project `gen-lang-client-0377346088`.
2. Navigate to **Build -> Authentication -> Sign-in method**.
3. Ensure **Email/Password** is **Enabled**.

---

## 2. Provision & Verify Admin Claims in Google Cloud Shell

`scripts/grant-admin-claim.mjs` uses the Firebase Admin SDK with Application Default Credentials (ADC) and must be executed from the **project owner's authenticated Google Cloud Shell** (or workstation authenticated as project owner). Do **not** grant `roles/firebaseauth.admin` to the AI Studio preview sandbox service account.

### Step A — Authenticate Cloud Shell & Verify Project
```bash
gcloud config set project gen-lang-client-0377346088
gcloud auth application-default login
gcloud auth application-default set-quota-project gen-lang-client-0377346088
```

### Step B — Dry-Run Preview (No Writes)
```bash
node scripts/grant-admin-claim.mjs \
  --email gaugehouse1998@gmail.com \
  --revoke-email <previous-admin-email> \
  --dry-run
```

### Step C — Grant Official Admin Claim & Revoke Previous Admin Claim
This script:
- Validates the Firebase project ID (`gen-lang-client-0377346088`), exact email, and optional `--expected-uid`.
- Finds the existing Firebase Authentication user by exact email (never deletes accounts, never creates duplicates, and never overwrites passwords).
- Grants `admin: true` to `gaugehouse1998@gmail.com` while preserving unrelated custom claims.
- Removes only the `admin` claim from `<previous-admin-email>` while keeping its Firebase Authentication account and customer data intact.

```bash
node scripts/grant-admin-claim.mjs \
  --email gaugehouse1998@gmail.com \
  --revoke-email <previous-admin-email>
```

### Step D — Verify Live Firebase Authentication Claims
```bash
node scripts/grant-admin-claim.mjs \
  --email gaugehouse1998@gmail.com \
  --revoke-email <previous-admin-email> \
  --verify
```

Confirm `"verified": true`, `"officialAdmin": { "email": "gaugehouse1998@gmail.com", "admin": true }`, and `"previousAdmin": { "admin": false }` in the JSON output.

---

## 3. Refresh ID Token & Sign In

- Open the Nafasat **Admin Portal** and sign in with `gaugehouse1998@gmail.com` and your existing private password (`adminSignInWithEmail` automatically forces `getIdTokenResult(true)` to read the latest server custom claims).
- If `gaugehouse1998@gmail.com` was already signed in before running the Cloud Shell script, click **Refresh Admin Verification** on the Admin Login dialog (or sign out and sign back in) to force an immediate ID-token refresh.

---

## 4. Rotating Your Administrator Password Inside the Admin Dashboard

Once signed into the Nafasat **Admin Portal** as `gaugehouse1998@gmail.com`:

1. Open the **Security** tab in the left sidebar.
2. Enter your **Current Password** (required by Firebase `reauthenticateWithCredential`).
3. Enter and confirm your **New Password** (minimum 12 characters, different from your current password).
4. Click **Update Administrator Password**.
