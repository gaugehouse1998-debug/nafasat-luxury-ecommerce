import { describe, it, expect, vi } from 'vitest';
import {
  EXPECTED_PROJECT_ID,
  OFFICIAL_ADMIN_EMAIL,
  formatCredentialRemediation,
  parseArgs,
  provisionAdminClaim,
  resolveProjectId,
  revokeAdminClaimIfPresent,
  verifyAdminMigration,
} from '../../scripts/grant-admin-claim.mjs';

describe('Admin provisioning script (scripts/grant-admin-claim.mjs)', () => {
  it('defaults to official administrator email gaugehouse1998@gmail.com and validates project ID', () => {
    expect(OFFICIAL_ADMIN_EMAIL).toBe('gaugehouse1998@gmail.com');
    expect(EXPECTED_PROJECT_ID).toBe('gen-lang-client-0377346088');
    expect(parseArgs([])).toEqual({
      email: 'gaugehouse1998@gmail.com',
      revoke: false,
      revokeEmail: '',
      expectedUid: '',
      projectId: '',
      dryRun: false,
      verifyOnly: false,
      createIfMissing: false,
    });

    expect(resolveProjectId('gen-lang-client-0377346088')).toBe('gen-lang-client-0377346088');
    expect(() => resolveProjectId('wrong-project-id')).toThrow(/Project ID mismatch/i);
  });

  it('stops safely when user is missing by default and stops on UID or email mismatch', async () => {
    const notFoundErr = Object.assign(new Error('User not found'), {
      code: 'auth/user-not-found',
    });

    const mockAuthMissing = {
      getUserByEmail: vi.fn().mockRejectedValue(notFoundErr),
      createUser: vi.fn(),
      setCustomUserClaims: vi.fn(),
      getUser: vi.fn(),
    };

    await expect(
      provisionAdminClaim({
        auth: mockAuthMissing,
        email: 'gaugehouse1998@gmail.com',
        projectId: EXPECTED_PROJECT_ID,
      })
    ).rejects.toThrow(/No existing Firebase Authentication account found/i);
    expect(mockAuthMissing.createUser).not.toHaveBeenCalled();

    const mockAuthUidMismatch = {
      getUserByEmail: vi.fn().mockResolvedValue({
        uid: 'Zvva9EugjJS1XNrmhBn8u8UCbYk2',
        email: 'gaugehouse1998@gmail.com',
        customClaims: {},
      }),
      setCustomUserClaims: vi.fn(),
      getUser: vi.fn(),
    };

    await expect(
      provisionAdminClaim({
        auth: mockAuthUidMismatch,
        email: 'gaugehouse1998@gmail.com',
        expectedUid: 'different-uid',
        projectId: EXPECTED_PROJECT_ID,
      })
    ).rejects.toThrow(/UID mismatch/i);
    expect(mockAuthUidMismatch.setCustomUserClaims).not.toHaveBeenCalled();
  });

  it('grants admin claim idempotently on repeated runs without creating duplicates or overwriting passwords', async () => {
    const mockAuthFirstRun = {
      getUserByEmail: vi.fn().mockResolvedValue({
        uid: 'Zvva9EugjJS1XNrmhBn8u8UCbYk2',
        email: 'gaugehouse1998@gmail.com',
        customClaims: { tier: 'founder' },
      }),
      createUser: vi.fn(),
      updateUser: vi.fn(),
      deleteUser: vi.fn(),
      setCustomUserClaims: vi.fn().mockResolvedValue(undefined),
      getUser: vi.fn().mockResolvedValue({
        uid: 'Zvva9EugjJS1XNrmhBn8u8UCbYk2',
        email: 'gaugehouse1998@gmail.com',
        customClaims: { tier: 'founder', admin: true },
      }),
    };

    const first = await provisionAdminClaim({
      auth: mockAuthFirstRun,
      email: 'GaugeHouse1998@gmail.com',
      projectId: EXPECTED_PROJECT_ID,
    });

    expect(mockAuthFirstRun.createUser).not.toHaveBeenCalled();
    expect(mockAuthFirstRun.updateUser).not.toHaveBeenCalled();
    expect(mockAuthFirstRun.deleteUser).not.toHaveBeenCalled();
    expect(mockAuthFirstRun.setCustomUserClaims).toHaveBeenCalledWith(
      'Zvva9EugjJS1XNrmhBn8u8UCbYk2',
      { tier: 'founder', admin: true }
    );
    expect(first.status).toBe('granted');
    expect(first.passwordStatus).toBe('preserved-existing');

    // Second run: already granted -> no redundant write
    const mockAuthRepeatRun = {
      getUserByEmail: vi.fn().mockResolvedValue({
        uid: 'Zvva9EugjJS1XNrmhBn8u8UCbYk2',
        email: 'gaugehouse1998@gmail.com',
        customClaims: { tier: 'founder', admin: true },
      }),
      createUser: vi.fn(),
      setCustomUserClaims: vi.fn(),
      getUser: vi.fn().mockResolvedValue({
        uid: 'Zvva9EugjJS1XNrmhBn8u8UCbYk2',
        email: 'gaugehouse1998@gmail.com',
        customClaims: { tier: 'founder', admin: true },
      }),
    };

    const second = await provisionAdminClaim({
      auth: mockAuthRepeatRun,
      email: 'gaugehouse1998@gmail.com',
      projectId: EXPECTED_PROJECT_ID,
    });

    expect(mockAuthRepeatRun.createUser).not.toHaveBeenCalled();
    expect(mockAuthRepeatRun.setCustomUserClaims).not.toHaveBeenCalled();
    expect(second.status).toBe('already-granted');
    expect(second.admin).toBe(true);
  });

  it('supports --dry-run without mutating claims and revokes only admin claim from retired account', async () => {
    const mockAuth = {
      getUserByEmail: vi.fn().mockResolvedValue({
        uid: 'uid-retired-1',
        email: 'retired-admin@example.com',
        customClaims: { admin: true, loyaltyTier: 'gold' },
      }),
      setCustomUserClaims: vi.fn().mockResolvedValue(undefined),
      getUser: vi.fn().mockResolvedValue({
        uid: 'uid-retired-1',
        email: 'retired-admin@example.com',
        customClaims: { loyaltyTier: 'gold' },
      }),
      deleteUser: vi.fn(),
      updateUser: vi.fn(),
    };

    const dry = await revokeAdminClaimIfPresent({
      auth: mockAuth,
      email: 'retired-admin@example.com',
      projectId: EXPECTED_PROJECT_ID,
      dryRun: true,
    });
    expect(dry.status).toBe('dry-run-would-revoke');
    expect(mockAuth.setCustomUserClaims).not.toHaveBeenCalled();

    const revoked = await revokeAdminClaimIfPresent({
      auth: mockAuth,
      email: 'retired-admin@example.com',
      projectId: EXPECTED_PROJECT_ID,
    });
    expect(mockAuth.setCustomUserClaims).toHaveBeenCalledWith('uid-retired-1', {
      loyaltyTier: 'gold',
    });
    expect(mockAuth.deleteUser).not.toHaveBeenCalled();
    expect(mockAuth.updateUser).not.toHaveBeenCalled();
    expect(revoked.status).toBe('revoked');
    expect(revoked.accountPreserved).toBe(true);
    expect(revoked.admin).toBe(false);
  });

  it('verifies live claims in --verify mode and prints Cloud Shell remediation on ADC/IAM errors', async () => {
    const mockAuthVerify = {
      getUserByEmail: vi
        .fn()
        .mockResolvedValueOnce({
          uid: 'Zvva9EugjJS1XNrmhBn8u8UCbYk2',
          email: 'gaugehouse1998@gmail.com',
          customClaims: { admin: true },
        })
        .mockResolvedValueOnce({
          uid: 'uid-retired-1',
          email: 'retired-admin@example.com',
          customClaims: { loyaltyTier: 'gold' },
        }),
    };

    const report = await verifyAdminMigration({
      auth: mockAuthVerify,
      email: 'gaugehouse1998@gmail.com',
      revokeEmail: 'retired-admin@example.com',
      projectId: EXPECTED_PROJECT_ID,
    });

    expect(report.verified).toBe(true);
    expect(report.officialAdmin.uid).toBe('Zvva9EugjJS1XNrmhBn8u8UCbYk2');
    expect(report.officialAdmin.admin).toBe(true);
    expect(report.previousAdmin?.admin).toBe(false);
    expect(report.previousAdmin?.status).toBe('revoked-confirmed');

    const remediation = formatCredentialRemediation(
      new Error('identitytoolkit.googleapis.com disabled on project 743842357149'),
      EXPECTED_PROJECT_ID
    );
    expect(remediation).toContain('Google Cloud Shell');
    expect(remediation).toContain('gcloud auth application-default login');
    expect(remediation).not.toContain('ais-sandbox');
  });
});
