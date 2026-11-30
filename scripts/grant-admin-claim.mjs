#!/usr/bin/env node
/**
 * NAFASAT Administrator Custom Claim Provisioning & Migration Script
 *
 * Production-safe, idempotent script for authenticated Google Cloud Shell or
 * authorized operator environments using Application Default Credentials (ADC).
 *
 * Usage:
 *   # Dry-run migration (no writes):
 *   node scripts/grant-admin-claim.mjs --email gaugehouse1998@gmail.com --revoke-email <previous-admin-email> --dry-run
 *
 *   # Execute migration (grant new admin, revoke only admin claim from old account):
 *   node scripts/grant-admin-claim.mjs --email gaugehouse1998@gmail.com --revoke-email <previous-admin-email>
 *
 *   # Verify live Firebase Authentication custom claims (read-only):
 *   node scripts/grant-admin-claim.mjs --email gaugehouse1998@gmail.com --revoke-email <previous-admin-email> --verify
 *
 * Never stores, resets, overwrites, or prints passwords or private keys.
 * Preserves unrelated custom claims and never deletes Firebase Auth accounts.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, applicationDefault, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const configPath = path.resolve(__dirname, '../firebase-applet-config.json');

export const EXPECTED_PROJECT_ID = 'gen-lang-client-0377346088';
export const OFFICIAL_ADMIN_EMAIL = 'gaugehouse1998@gmail.com';
const COMPLETE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function parseArgs(argv) {
  let email = OFFICIAL_ADMIN_EMAIL;
  let revoke = false;
  let revokeEmail = '';
  let expectedUid = '';
  let projectId = '';
  let dryRun = false;
  let verifyOnly = false;
  let createIfMissing = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--email' && argv[i + 1]) {
      email = argv[i + 1].trim().toLowerCase();
      i += 1;
    } else if (arg.startsWith('--email=')) {
      email = arg.slice('--email='.length).trim().toLowerCase();
    } else if (arg === '--revoke') {
      revoke = true;
    } else if (arg === '--revoke-email' && argv[i + 1]) {
      revokeEmail = argv[i + 1].trim().toLowerCase();
      i += 1;
    } else if (arg.startsWith('--revoke-email=')) {
      revokeEmail = arg.slice('--revoke-email='.length).trim().toLowerCase();
    } else if (arg === '--expected-uid' && argv[i + 1]) {
      expectedUid = argv[i + 1].trim();
      i += 1;
    } else if (arg.startsWith('--expected-uid=')) {
      expectedUid = arg.slice('--expected-uid='.length).trim();
    } else if (arg === '--project' && argv[i + 1]) {
      projectId = argv[i + 1].trim();
      i += 1;
    } else if (arg.startsWith('--project=')) {
      projectId = arg.slice('--project='.length).trim();
    } else if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--verify') {
      verifyOnly = true;
    } else if (arg === '--create-if-missing') {
      createIfMissing = true;
    }
  }

  return {
    email,
    revoke,
    revokeEmail,
    expectedUid,
    projectId,
    dryRun,
    verifyOnly,
    createIfMissing,
  };
}

export function resolveProjectId(cliProjectId) {
  let resolved = '';
  if (cliProjectId) {
    resolved = cliProjectId.trim();
  } else if (process.env.FIREBASE_PROJECT_ID) {
    resolved = process.env.FIREBASE_PROJECT_ID.trim();
  } else if (fs.existsSync(configPath)) {
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    if (config.projectId) {
      resolved = String(config.projectId).trim();
    }
  }

  if (!resolved) {
    throw new Error('Could not resolve Firebase project ID. Pass --project gen-lang-client-0377346088.');
  }

  if (resolved !== EXPECTED_PROJECT_ID) {
    throw new Error(
      `Project ID mismatch: resolved "${resolved}", expected "${EXPECTED_PROJECT_ID}". Aborting safely without modifying Firebase Authentication.`
    );
  }

  return resolved;
}

function assertCompleteEmail(email, label = 'email') {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) {
    throw new Error(`Missing required ${label} address.`);
  }
  if (!COMPLETE_EMAIL_REGEX.test(normalized)) {
    throw new Error(
      `"${normalized}" is not a complete valid email address (for example, missing domain extension such as .com or .pk). Refusing to guess or modify the address.`
    );
  }
  return normalized;
}

function assertExactUserRecord(userRecord, normalizedEmail, expectedUid = '') {
  const recordEmail = String(userRecord.email || '').trim().toLowerCase();
  if (recordEmail !== normalizedEmail) {
    throw new Error(
      `Email mismatch on Firebase Auth record: expected "${normalizedEmail}", received "${userRecord.email}". Aborting safely.`
    );
  }
  if (expectedUid && userRecord.uid !== expectedUid) {
    throw new Error(
      `UID mismatch for "${normalizedEmail}": expected "${expectedUid}", found "${userRecord.uid}". Aborting safely.`
    );
  }
}

export async function revokeAdminClaimIfPresent({
  auth,
  email,
  projectId,
  dryRun = false,
}) {
  const normalizedEmail = assertCompleteEmail(email, 'revoke-email');

  try {
    const userRecord = await auth.getUserByEmail(normalizedEmail);
    assertExactUserRecord(userRecord, normalizedEmail);

    const currentClaims = { ...(userRecord.customClaims || {}) };
    const hadAdminClaim = currentClaims.admin === true || 'admin' in currentClaims;

    if (dryRun) {
      return {
        status: hadAdminClaim ? 'dry-run-would-revoke' : 'dry-run-already-non-admin',
        dryRun: true,
        accountPreserved: true,
        projectId,
        uid: userRecord.uid,
        email: userRecord.email,
        admin: currentClaims.admin === true,
        claims: currentClaims,
      };
    }

    if (hadAdminClaim) {
      delete currentClaims.admin;
      await auth.setCustomUserClaims(userRecord.uid, currentClaims);
    }

    const verified = await auth.getUser(userRecord.uid);
    if (verified.customClaims?.admin === true) {
      throw new Error(
        `Verification failed: "${verified.email}" (${verified.uid}) still has admin: true after revocation.`
      );
    }

    return {
      status: hadAdminClaim ? 'revoked' : 'already-non-admin',
      accountPreserved: true,
      projectId,
      uid: verified.uid,
      email: verified.email,
      admin: Boolean(verified.customClaims?.admin),
      claims: verified.customClaims || {},
    };
  } catch (err) {
    if (err?.code === 'auth/user-not-found') {
      return {
        status: 'not-found',
        accountPreserved: false,
        projectId,
        email: normalizedEmail,
        uid: null,
        admin: false,
      };
    }
    throw err;
  }
}

export async function provisionAdminClaim({
  auth,
  email = OFFICIAL_ADMIN_EMAIL,
  revoke = false,
  expectedUid = '',
  projectId = EXPECTED_PROJECT_ID,
  dryRun = false,
  createIfMissing = false,
}) {
  if (projectId !== EXPECTED_PROJECT_ID) {
    throw new Error(
      `Project ID mismatch: "${projectId}" does not match expected "${EXPECTED_PROJECT_ID}".`
    );
  }

  const normalizedEmail = assertCompleteEmail(email, 'administrator email');

  let userRecord = null;
  let accountStatus = 'existing';

  try {
    userRecord = await auth.getUserByEmail(normalizedEmail);
    assertExactUserRecord(userRecord, normalizedEmail, expectedUid);
  } catch (err) {
    if (err?.code !== 'auth/user-not-found') {
      throw err;
    }

    if (revoke || !createIfMissing) {
      throw new Error(
        `No existing Firebase Authentication account found for "${normalizedEmail}" in project "${projectId}". Sign in or create the account in Firebase Console first, or pass --create-if-missing.`
      );
    }

    if (dryRun) {
      return {
        status: 'dry-run-would-create-and-grant',
        dryRun: true,
        accountStatus: 'missing',
        passwordStatus: 'untouched',
        projectId,
        uid: null,
        email: normalizedEmail,
        admin: false,
        claims: {},
      };
    }

    try {
      userRecord = await auth.createUser({
        email: normalizedEmail,
        emailVerified: true,
        displayName: 'Nafasat Administrator',
      });
      accountStatus = 'created';
      assertExactUserRecord(userRecord, normalizedEmail, expectedUid);
    } catch (createErr) {
      if (createErr?.code === 'auth/email-already-exists') {
        userRecord = await auth.getUserByEmail(normalizedEmail);
        accountStatus = 'existing';
        assertExactUserRecord(userRecord, normalizedEmail, expectedUid);
      } else {
        throw createErr;
      }
    }
  }

  const currentClaims = { ...(userRecord.customClaims || {}) };
  const currentlyAdmin = currentClaims.admin === true;

  if (dryRun) {
    return {
      status: revoke
        ? currentlyAdmin || 'admin' in currentClaims
          ? 'dry-run-would-revoke'
          : 'dry-run-already-non-admin'
        : currentlyAdmin
          ? 'dry-run-already-granted'
          : 'dry-run-would-grant',
      dryRun: true,
      accountStatus,
      passwordStatus: 'preserved-existing',
      projectId,
      uid: userRecord.uid,
      email: userRecord.email,
      admin: currentlyAdmin,
      claims: currentClaims,
    };
  }

  let updatedClaims = { ...currentClaims };
  let changed = false;

  if (revoke) {
    if ('admin' in updatedClaims) {
      delete updatedClaims.admin;
      changed = true;
    }
  } else if (updatedClaims.admin !== true) {
    updatedClaims.admin = true;
    changed = true;
  }

  if (changed) {
    await auth.setCustomUserClaims(userRecord.uid, updatedClaims);
  }

  const verified = await auth.getUser(userRecord.uid);
  const verifiedAdmin = verified.customClaims?.admin === true;

  if (revoke && verifiedAdmin) {
    throw new Error(
      `Verification failed: "${verified.email}" (${verified.uid}) still has admin: true.`
    );
  }
  if (!revoke && !verifiedAdmin) {
    throw new Error(
      `Verification failed: "${verified.email}" (${verified.uid}) does not have admin: true after update.`
    );
  }

  return {
    status: revoke
      ? changed
        ? 'revoked'
        : 'already-non-admin'
      : changed
        ? 'granted'
        : 'already-granted',
    accountStatus,
    passwordStatus: 'preserved-existing',
    projectId,
    uid: verified.uid,
    email: verified.email,
    admin: verifiedAdmin,
    claims: verified.customClaims || {},
    note: 'Force an ID token refresh in the app (sign out and back in, or use Refresh Admin Verification on the Admin Login panel) so the updated claim takes effect immediately.',
  };
}

export async function verifyAdminMigration({
  auth,
  email = OFFICIAL_ADMIN_EMAIL,
  revokeEmail = '',
  expectedUid = '',
  projectId = EXPECTED_PROJECT_ID,
}) {
  if (projectId !== EXPECTED_PROJECT_ID) {
    throw new Error(
      `Project ID mismatch: "${projectId}" does not match expected "${EXPECTED_PROJECT_ID}".`
    );
  }

  const normalizedAdminEmail = assertCompleteEmail(email, 'administrator email');
  const adminUser = await auth.getUserByEmail(normalizedAdminEmail);
  assertExactUserRecord(adminUser, normalizedAdminEmail, expectedUid);

  const adminRecord = {
    email: adminUser.email,
    uid: adminUser.uid,
    admin: adminUser.customClaims?.admin === true,
    claims: adminUser.customClaims || {},
    verified: adminUser.customClaims?.admin === true,
  };

  let revokedRecord = null;
  if (revokeEmail) {
    const normalizedRevokeEmail = assertCompleteEmail(revokeEmail, 'revoke-email');
    try {
      const oldUser = await auth.getUserByEmail(normalizedRevokeEmail);
      assertExactUserRecord(oldUser, normalizedRevokeEmail);
      revokedRecord = {
        status: oldUser.customClaims?.admin === true ? 'still-admin-error' : 'revoked-confirmed',
        accountExists: true,
        email: oldUser.email,
        uid: oldUser.uid,
        admin: Boolean(oldUser.customClaims?.admin),
        claims: oldUser.customClaims || {},
        verified: oldUser.customClaims?.admin !== true,
      };
    } catch (err) {
      if (err?.code === 'auth/user-not-found') {
        revokedRecord = {
          status: 'not-found',
          accountExists: false,
          email: normalizedRevokeEmail,
          uid: null,
          admin: false,
          verified: true,
        };
      } else {
        throw err;
      }
    }
  }

  const allVerified =
    adminRecord.verified && (revokedRecord ? revokedRecord.verified : true);

  return {
    mode: 'verify',
    projectId,
    verified: allVerified,
    officialAdmin: adminRecord,
    ...(revokedRecord ? { previousAdmin: revokedRecord } : {}),
  };
}

export function formatCredentialRemediation(err, projectId = EXPECTED_PROJECT_ID) {
  const message = err?.message || String(err || '');
  const isCredentialOrIamIssue =
    /Could not load the default credentials|UNAUTHENTICATED|PERMISSION_DENIED|invalid_grant|identitytoolkit\.googleapis\.com|insufficient authentication scopes/i.test(
      message
    );

  if (!isCredentialOrIamIssue) {
    return `Failed to update admin custom claim: ${message}`;
  }

  return [
    `Authentication / IAM Error: ${message}`,
    '',
    'This script must run from the project owner’s authenticated Google Cloud Shell (or workstation with project owner / Firebase Auth Admin ADC), NOT an unprivileged sandbox service account.',
    '',
    'Run these exact commands in Google Cloud Shell:',
    `  gcloud config set project ${projectId}`,
    '  gcloud auth application-default login',
    `  gcloud auth application-default set-quota-project ${projectId}`,
    `  node scripts/grant-admin-claim.mjs --email ${OFFICIAL_ADMIN_EMAIL} --revoke-email <previous-admin-email>`,
    `  node scripts/grant-admin-claim.mjs --email ${OFFICIAL_ADMIN_EMAIL} --revoke-email <previous-admin-email> --verify`,
  ].join('\n');
}

async function main() {
  const {
    email,
    revoke,
    revokeEmail,
    expectedUid,
    projectId: cliProjectId,
    dryRun,
    verifyOnly,
    createIfMissing,
  } = parseArgs(process.argv.slice(2));
  const projectId = resolveProjectId(cliProjectId);

  const app =
    getApps().length > 0
      ? getApp()
      : initializeApp({
          credential: applicationDefault(),
          projectId,
        });

  const auth = getAuth(app);

  if (verifyOnly) {
    const verification = await verifyAdminMigration({
      auth,
      email,
      revokeEmail,
      expectedUid,
      projectId,
    });
    console.log(JSON.stringify(verification, null, 2));
    if (!verification.verified) {
      process.exitCode = 1;
    }
    return;
  }

  const primary = await provisionAdminClaim({
    auth,
    email,
    revoke,
    expectedUid,
    projectId,
    dryRun,
    createIfMissing,
  });

  if (revokeEmail && revokeEmail !== email) {
    const revokedTarget = await revokeAdminClaimIfPresent({
      auth,
      email: revokeEmail,
      projectId,
      dryRun,
    });
    console.log(JSON.stringify({ projectId, dryRun, officialAdmin: primary, previousAdmin: revokedTarget }, null, 2));
    return;
  }

  console.log(JSON.stringify(primary, null, 2));
}

const isDirectExecution =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === __filename;

if (isDirectExecution) {
  main().catch((err) => {
    console.error(formatCredentialRemediation(err, EXPECTED_PROJECT_ID));
    process.exit(1);
  });
}
