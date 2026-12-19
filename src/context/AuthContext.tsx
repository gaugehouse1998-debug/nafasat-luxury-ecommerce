import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  onIdTokenChanged,
  signOut as firebaseSignOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  verifyBeforeUpdateEmail,
  reload,
  updateProfile,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { auth, functions } from '../firebase';
import { UserProfile } from '../types';
import { getUserProfile, saveUserProfile, checkIsAdmin } from '../services/storeService';

const SESSION_EXPIRED_CODES = new Set([
  'auth/user-token-expired',
  'auth/invalid-user-token',
  'auth/user-disabled',
]);

export function formatFirebaseAuthError(err: unknown, fallback: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Verify your credentials, or create an account if you are new to Nafasat.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in or use the password reset option.';
    case 'auth/invalid-email':
    case 'auth/missing-email':
      return 'Please enter a valid email address.';
    case 'auth/operation-not-allowed':
      return 'Email and password registration is not enabled in Firebase Authentication. Please contact the store administrator.';
    case 'auth/weak-password':
      return 'This password does not meet the Firebase Authentication password policy. Please choose a stronger password.';
    case 'auth/user-disabled':
      return 'This account has been disabled in Firebase Authentication.';
    case 'auth/user-token-expired':
    case 'auth/invalid-user-token':
      return 'Your authentication session has expired. Please sign in again.';
    case 'auth/requires-recent-login':
      return 'For security, please re-authenticate or sign in again before updating credentials.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a few minutes before trying again.';
    case 'auth/network-request-failed':
      return 'Network error while reaching Firebase Authentication. Check your connection and try again.';
    case 'auth/weak-password':
      return 'Password is too weak. Choose at least 12 characters with mixed letters, numbers, and symbols.';
    default:
      return err instanceof Error && err.message ? err.message : fallback;
  }
}

function isSessionExpiredError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  return SESSION_EXPIRED_CODES.has(code);
}

interface AuthContextType {
  currentUser: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  isLoading: boolean;
  signUpWithEmail: (email: string, pass: string, name: string) => Promise<void>;
  signInWithEmail: (email: string, pass: string) => Promise<void>;
  adminSignInWithEmail: (email: string, pass: string) => Promise<boolean>;
  changeAdminPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  updateAdminProfile: (displayName: string, phoneNumber: string) => Promise<void>;
  requestAdminEmailChange: (currentPassword: string, newEmail: string) => Promise<void>;
  sendAdminVerificationEmail: () => Promise<void>;
  refreshClaims: () => Promise<boolean>;
  sendResetEmail: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const clearAuthState = () => {
    setCurrentUser(null);
    setUserProfile(null);
    setIsAdmin(false);
  };

  const handleExpiredSession = async () => {
    try {
      await firebaseSignOut(auth);
    } catch {
      // Ignore sign-out errors when clearing expired local session
    }
    clearAuthState();
  };

  const evaluateAdminStatus = async (user: User, forceRefresh = false): Promise<boolean> => {
    if (forceRefresh && typeof user.getIdTokenResult === 'function') {
      try {
        const tokenResult = await user.getIdTokenResult(true);
        return tokenResult.claims?.admin === true;
      } catch (err) {
        if (isSessionExpiredError(err)) {
          await handleExpiredSession();
          throw new Error(formatFirebaseAuthError(err, 'Session expired. Please sign in again.'));
        }
        return false;
      }
    }

    try {
      return await checkIsAdmin(user, forceRefresh);
    } catch (err) {
      if (isSessionExpiredError(err)) {
        await handleExpiredSession();
        throw new Error(formatFirebaseAuthError(err, 'Session expired. Please sign in again.'));
      }
      return false;
    }
  };

  const fetchProfile = async (user: User, forceClaimRefresh = false): Promise<boolean> => {
    let isVerifiedAdmin = false;
    try {
      isVerifiedAdmin = await evaluateAdminStatus(user, forceClaimRefresh);
      setIsAdmin(isVerifiedAdmin);

      let profile = await getUserProfile(user.uid);

      if (!profile) {
        profile = {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email?.split('@')[0] || 'Nafasat Patron',
          role: isVerifiedAdmin ? 'admin' : 'customer',
          addresses: [],
          createdAt: new Date().toISOString(),
        };
        await saveUserProfile(profile);
      } else {
        const needsBackfill = !profile.uid || typeof profile.email !== 'string' || !profile.role;
        const needsRoleDowngrade = !isVerifiedAdmin && profile.role === 'admin';

        profile = {
          ...profile,
          uid: profile.uid || user.uid,
          email: profile.email || user.email || '',
          displayName:
            profile.displayName || user.displayName || user.email?.split('@')[0] || 'Nafasat Patron',
          role: needsRoleDowngrade
            ? 'customer'
            : profile.role === 'admin' && isVerifiedAdmin
              ? 'admin'
              : 'customer',
        };

        if (needsRoleDowngrade || needsBackfill) {
          await saveUserProfile(profile);
        }
      }

      setUserProfile(profile);
      return isVerifiedAdmin;
    } catch (err) {
      if (isSessionExpiredError(err)) {
        throw err;
      }
      console.warn('Profile fetch error:', err);
      // Fail-closed: never elevate admin on error
      setIsAdmin(isVerifiedAdmin);
      setUserProfile({
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || 'Patron',
        role: 'customer',
        createdAt: new Date().toISOString(),
      });
      return isVerifiedAdmin;
    }
  };

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        try {
          await fetchProfile(user, false);
        } catch {
          clearAuthState();
        }
      } else {
        clearAuthState();
      }
      setIsLoading(false);
    });

    const unsubscribeToken =
      typeof onIdTokenChanged === 'function'
        ? onIdTokenChanged(auth, async (user) => {
            if (!user) {
              clearAuthState();
              return;
            }
            try {
              const verified = await evaluateAdminStatus(user, false);
              setIsAdmin(verified);
            } catch {
              // Expired session handled in evaluateAdminStatus
            }
          })
        : () => {};

    return () => {
      unsubscribeAuth();
      unsubscribeToken();
    };
  }, []);

  const signUpWithEmail = async (email: string, pass: string, name: string) => {
    setIsLoading(true);
    try {
      const res = await createUserWithEmailAndPassword(auth, email.trim(), pass);
      if (res.user) {
        await updateProfile(res.user, { displayName: name.trim() });
        await fetchProfile(res.user, false);
      }
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err, 'Could not create customer account.'));
    } finally {
      setIsLoading(false);
    }
  };

  const signInWithEmail = async (email: string, pass: string) => {
    setIsLoading(true);
    try {
      const res = await signInWithEmailAndPassword(auth, email.trim(), pass);
      if (res.user) {
        await fetchProfile(res.user, true);
      }
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err, 'Could not sign in with those credentials.'));
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Dedicated Admin Email/Password login:
   * Authenticates with Firebase Email/Password, forces a fresh ID token,
   * and verifies server-issued custom claim `admin === true`.
   */
  const adminSignInWithEmail = async (email: string, pass: string): Promise<boolean> => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !pass) {
      throw new Error('Please enter both your administrator email address and password.');
    }

    setIsLoading(true);
    try {
      const res = await signInWithEmailAndPassword(auth, trimmedEmail, pass);
      if (res.user) {
        const isVerifiedAdmin = await fetchProfile(res.user, true);
        if (!isVerifiedAdmin) {
          setIsAdmin(false);
        }
        return isVerifiedAdmin;
      }
      return false;
    } catch (err) {
      throw new Error(
        formatFirebaseAuthError(err, 'Invalid administrator email or password.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Re-authenticates the active administrator with their current password
   * and updates the Firebase Auth password in place.
   */
  const changeAdminPassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<void> => {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new Error('No authenticated administrator session found.');
    }

    const stillAdmin = await evaluateAdminStatus(user, true);
    if (!stillAdmin) {
      setIsAdmin(false);
      throw new Error('Administrator privileges could not be verified. Please sign in again.');
    }

    if (!currentPassword) {
      throw new Error('Please enter your current password.');
    }
    if (newPassword.length < 12) {
      throw new Error('New password must be at least 12 characters long.');
    }
    if (newPassword === currentPassword) {
      throw new Error('New password must differ from your current password.');
    }

    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
    } catch (err) {
      if (isSessionExpiredError(err)) {
        await handleExpiredSession();
      }
      throw new Error(
        formatFirebaseAuthError(
          err,
          'Failed to update password. Verify your current password and try again.'
        )
      );
    }
  };

  const updateAdminProfile = async (displayName: string, phoneNumber: string): Promise<void> => {
    const user = auth.currentUser;
    if (!user) throw new Error('No authenticated administrator session found.');
    const stillAdmin = await evaluateAdminStatus(user, true);
    if (!stillAdmin) {
      setIsAdmin(false);
      throw new Error('Administrator privileges could not be verified. Please sign in again.');
    }

    const cleanName = displayName.trim().slice(0, 100);
    const cleanPhone = phoneNumber.trim().slice(0, 30);
    if (!cleanName) throw new Error('Please enter an administrator display name.');

    await updateProfile(user, { displayName: cleanName });
    const nextProfile: UserProfile = {
      uid: user.uid,
      email: user.email || '',
      displayName: cleanName,
      phoneNumber: cleanPhone,
      role: 'admin',
      addresses: userProfile?.addresses || [],
      createdAt: userProfile?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await saveUserProfile(nextProfile);
    setCurrentUser(user);
    setUserProfile(nextProfile);
  };

  const requestAdminEmailChange = async (currentPassword: string, newEmail: string): Promise<void> => {
    const user = auth.currentUser;
    if (!user || !user.email) throw new Error('No authenticated administrator session found.');
    const stillAdmin = await evaluateAdminStatus(user, true);
    if (!stillAdmin) {
      setIsAdmin(false);
      throw new Error('Administrator privileges could not be verified. Please sign in again.');
    }
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid new email address.');
    }
    if (cleanEmail === user.email.toLowerCase()) {
      throw new Error('The new email address is the same as the current address.');
    }
    if (!currentPassword) throw new Error('Enter your current password to authorize this change.');

    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
      await verifyBeforeUpdateEmail(user, cleanEmail);
    } catch (err) {
      if (isSessionExpiredError(err)) await handleExpiredSession();
      throw new Error(formatFirebaseAuthError(err, 'Unable to request the email change.'));
    }
  };

  const sendAdminVerificationEmail = async (): Promise<void> => {
    const user = auth.currentUser;
    if (!user || user.email?.toLowerCase() !== 'parusahsan1@gmail.com' || user.uid !== 'dTbz2YCJyuVKfvQ7qCoYsjZLPDi2') {
      throw new Error('Email verification is available only for the configured Nafasat administrator account.');
    }
    await reload(user);
    if (user.emailVerified) return;
    await sendEmailVerification(user);
    setCurrentUser(user);
  };

  const refreshClaims = async (): Promise<boolean> => {
    const user = auth.currentUser;
    if (!user) {
      setIsAdmin(false);
      return false;
    }
    await reload(user);
    setCurrentUser(user);
    const verified = await evaluateAdminStatus(user, true);
    setIsAdmin(verified);
    return verified;
  };

  const sendResetEmail = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err, 'Could not send password reset email.'));
    }
  };

  const logout = async () => {
    await firebaseSignOut(auth);
    clearAuthState();
  };

  const refreshProfile = async () => {
    if (currentUser) {
      await fetchProfile(currentUser, true);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile,
        isAdmin,
        isLoading,
        signUpWithEmail,
        signInWithEmail,
        adminSignInWithEmail,
        changeAdminPassword,
        updateAdminProfile,
        requestAdminEmailChange,
        sendAdminVerificationEmail,
        refreshClaims,
        sendResetEmail,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
