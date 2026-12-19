import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mockSignInWithEmailAndPassword = vi.fn();
const mockUpdatePassword = vi.fn();
const mockReauthenticateWithCredential = vi.fn();
const mockSignOut = vi.fn();

const { mockAuthState, authHolder } = vi.hoisted(() => ({
  mockAuthState: {
    currentUser: null as unknown,
  },
  authHolder: {
    authCallback: null as ((user: unknown) => Promise<void> | void) | null,
    tokenCallback: null as ((user: unknown) => Promise<void> | void) | null,
  },
}));

vi.mock('../../src/firebase', () => ({
  auth: mockAuthState,
}));

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn((_auth: unknown, cb: (user: unknown) => void) => {
    authHolder.authCallback = cb;
    cb(null);
    return vi.fn();
  }),
  onIdTokenChanged: vi.fn((_auth: unknown, cb: (user: unknown) => void) => {
    authHolder.tokenCallback = cb;
    return vi.fn();
  }),
  signOut: (...args: unknown[]) => mockSignOut(...args),
  createUserWithEmailAndPassword: vi.fn(),
  signInWithEmailAndPassword: (...args: unknown[]) => mockSignInWithEmailAndPassword(...args),
  sendPasswordResetEmail: vi.fn(),
  sendEmailVerification: vi.fn().mockResolvedValue(undefined),
  verifyBeforeUpdateEmail: vi.fn().mockResolvedValue(undefined),
  reload: vi.fn().mockResolvedValue(undefined),
  updateProfile: vi.fn(),
  EmailAuthProvider: {
    credential: vi.fn((email: string, pwd: string) => ({ email, pwd })),
  },
  reauthenticateWithCredential: (...args: unknown[]) =>
    mockReauthenticateWithCredential(...args),
  updatePassword: (...args: unknown[]) => mockUpdatePassword(...args),
}));

const mockCheckIsAdmin = vi.fn();
const mockGetUserProfile = vi.fn();
const mockSaveUserProfile = vi.fn();

vi.mock('../../src/services/storeService', () => ({
  checkIsAdmin: (...args: unknown[]) => mockCheckIsAdmin(...args),
  getUserProfile: (...args: unknown[]) => mockGetUserProfile(...args),
  saveUserProfile: (...args: unknown[]) => mockSaveUserProfile(...args),
}));

import { AuthProvider, useAuth } from '../../src/context/AuthContext';

const AuthHarness: React.FC = () => {
  const {
    currentUser,
    userProfile,
    isAdmin,
    adminSignInWithEmail,
    changeAdminPassword,
    refreshClaims,
    logout,
  } = useAuth();
  const [statusMsg, setStatusMsg] = React.useState('');

  return (
    <div>
      <div data-testid="user-email">{currentUser?.email || 'none'}</div>
      <div data-testid="is-admin">{isAdmin ? 'true' : 'false'}</div>
      <div data-testid="profile-role">{userProfile?.role || 'none'}</div>
      <div data-testid="status-msg">{statusMsg}</div>

      <button
        type="button"
        onClick={async () => {
          try {
            const ok = await adminSignInWithEmail('customer@example.com', 'CustomerPass123!');
            setStatusMsg(ok ? 'admin-granted' : 'admin-denied');
          } catch (err: unknown) {
            setStatusMsg(err instanceof Error ? err.message : 'signin-error');
          }
        }}
      >
        Attempt Admin SignIn
      </button>

      <button
        type="button"
        onClick={async () => {
          try {
            const ok = await refreshClaims();
            setStatusMsg(ok ? 'claims-refreshed-admin' : 'claims-refreshed-non-admin');
          } catch (err: unknown) {
            setStatusMsg(err instanceof Error ? err.message : 'refresh-error');
          }
        }}
      >
        Force Refresh Claims
      </button>

      <button
        type="button"
        onClick={async () => {
          try {
            await changeAdminPassword('OldPass123456', 'NewStrongPass123!');
            setStatusMsg('pwd-updated');
          } catch (err: unknown) {
            setStatusMsg(err instanceof Error ? err.message : 'pwd-error');
          }
        }}
      >
        Attempt Change Admin Password
      </button>

      <button type="button" onClick={logout}>
        Sign Out
      </button>
    </div>
  );
};

describe('AuthContext Custom-Claim Isolation, Token Refresh & Session Expiry', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.currentUser = null;
    authHolder.authCallback = null;
    authHolder.tokenCallback = null;
    mockSignOut.mockResolvedValue(undefined);
  });

  it('denies admin privileges to normal or revoked accounts even if Firestore profile.role === admin', async () => {
    const user = userEvent.setup();
    const customerUser = {
      uid: 'cust-101',
      email: 'customer@example.com',
      displayName: 'Customer',
      getIdTokenResult: vi.fn().mockResolvedValue({ claims: {} }),
    };

    mockSignInWithEmailAndPassword.mockResolvedValue({ user: customerUser });
    mockCheckIsAdmin.mockResolvedValue(false);
    mockGetUserProfile.mockResolvedValue({
      uid: 'cust-101',
      email: 'customer@example.com',
      displayName: 'Customer',
      role: 'admin',
      createdAt: '2026-04-01T00:00:00Z',
    });
    mockSaveUserProfile.mockResolvedValue(undefined);

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    mockAuthState.currentUser = customerUser;
    await user.click(screen.getByRole('button', { name: 'Attempt Admin SignIn' }));

    await waitFor(() => {
      expect(screen.getByTestId('status-msg')).toHaveTextContent('admin-denied');
    });
    expect(customerUser.getIdTokenResult).toHaveBeenCalledWith(true);
    expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
    expect(screen.getByTestId('profile-role')).toHaveTextContent('customer');
    expect(mockSaveUserProfile).toHaveBeenCalledWith(
      expect.objectContaining({ uid: 'cust-101', role: 'customer' })
    );

    await user.click(screen.getByRole('button', { name: 'Attempt Change Admin Password' }));
    await waitFor(() => {
      expect(screen.getByTestId('status-msg')).toHaveTextContent(
        /Administrator privileges could not be verified/i
      );
    });
    expect(mockUpdatePassword).not.toHaveBeenCalled();
  });

  it('handles Firebase Auth credential errors cleanly on admin login and password rotation', async () => {
    const user = userEvent.setup();
    mockSignInWithEmailAndPassword.mockRejectedValue(
      Object.assign(new Error('Firebase: Error (auth/invalid-credential).'), {
        code: 'auth/invalid-credential',
      })
    );

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    await user.click(screen.getByRole('button', { name: 'Attempt Admin SignIn' }));
    await waitFor(() => {
      expect(screen.getByTestId('status-msg')).toHaveTextContent(
        /Invalid email or password/i
      );
    });
  });

  it('forces ID token refresh, updates on token revocation, and clears expired sessions', async () => {
    const user = userEvent.setup();
    const getIdTokenResult = vi
      .fn()
      .mockResolvedValueOnce({ claims: {} })
      .mockResolvedValueOnce({ claims: { admin: true } })
      .mockRejectedValueOnce(
        Object.assign(new Error('Token expired'), { code: 'auth/user-token-expired' })
      );

    const migratingUser = {
      uid: 'Zvva9EugjJS1XNrmhBn8u8UCbYk2',
      email: 'gaugehouse1998@gmail.com',
      displayName: 'Nafasat Administrator',
      getIdTokenResult,
    };

    mockCheckIsAdmin.mockResolvedValue(false);
    mockGetUserProfile.mockResolvedValue({
      uid: 'Zvva9EugjJS1XNrmhBn8u8UCbYk2',
      email: 'gaugehouse1998@gmail.com',
      displayName: 'Nafasat Administrator',
      role: 'customer',
      createdAt: '2026-04-01T00:00:00Z',
    });

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    mockAuthState.currentUser = migratingUser;
    if (authHolder.authCallback) {
      await authHolder.authCallback(migratingUser);
    }

    await waitFor(() => {
      expect(screen.getByTestId('user-email')).toHaveTextContent('gaugehouse1998@gmail.com');
      expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
    });

    // First refresh: still missing claim
    await user.click(screen.getByRole('button', { name: 'Force Refresh Claims' }));
    await waitFor(() => {
      expect(screen.getByTestId('status-msg')).toHaveTextContent('claims-refreshed-non-admin');
    });
    expect(getIdTokenResult).toHaveBeenCalledWith(true);

    // Second refresh after Cloud Shell script grants claim: admin becomes true
    await user.click(screen.getByRole('button', { name: 'Force Refresh Claims' }));
    await waitFor(() => {
      expect(screen.getByTestId('status-msg')).toHaveTextContent('claims-refreshed-admin');
      expect(screen.getByTestId('is-admin')).toHaveTextContent('true');
    });

    // Simulate background token refresh dropping admin claim
    mockCheckIsAdmin.mockResolvedValueOnce(false);
    if (authHolder.tokenCallback) {
      await authHolder.tokenCallback(migratingUser);
    }
    await waitFor(() => {
      expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
    });

    // Simulate expired token on refresh -> signs out and clears session
    await user.click(screen.getByRole('button', { name: 'Force Refresh Claims' }));
    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('user-email')).toHaveTextContent('none');
      expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
      expect(screen.getByTestId('status-msg')).toHaveTextContent(/session has expired/i);
    });
  });

  it('grants admin privileges and allows password rotation only when Firebase custom claim admin === true', async () => {
    const user = userEvent.setup();
    const adminUser = {
      uid: 'Zvva9EugjJS1XNrmhBn8u8UCbYk2',
      email: 'gaugehouse1998@gmail.com',
      displayName: 'Nafasat Administrator',
      getIdTokenResult: vi.fn().mockResolvedValue({ claims: { admin: true } }),
    };

    mockCheckIsAdmin.mockResolvedValue(true);
    mockGetUserProfile.mockResolvedValue({
      uid: 'Zvva9EugjJS1XNrmhBn8u8UCbYk2',
      email: 'gaugehouse1998@gmail.com',
      displayName: 'Nafasat Administrator',
      role: 'admin',
      createdAt: '2026-04-01T00:00:00Z',
    });
    mockReauthenticateWithCredential.mockResolvedValue(undefined);
    mockUpdatePassword.mockResolvedValue(undefined);

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    mockAuthState.currentUser = adminUser;
    if (authHolder.authCallback) {
      await authHolder.authCallback(adminUser);
    }

    await waitFor(() => {
      expect(screen.getByTestId('is-admin')).toHaveTextContent('true');
      expect(screen.getByTestId('user-email')).toHaveTextContent('gaugehouse1998@gmail.com');
    });

    await user.click(screen.getByRole('button', { name: 'Attempt Change Admin Password' }));
    await waitFor(() => {
      expect(screen.getByTestId('status-msg')).toHaveTextContent('pwd-updated');
    });
    expect(mockReauthenticateWithCredential).toHaveBeenCalledTimes(1);
    expect(mockUpdatePassword).toHaveBeenCalledWith(adminUser, 'NewStrongPass123!');
  });
});
