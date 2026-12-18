import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { getUserWishlist, saveUserWishlist } from '../services/storeService';

interface WishlistContextType {
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  isInWishlist: (productId: string) => boolean;
  wishlistCount: number;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);
const GUEST_WISHLIST_KEY = 'nafasat_wishlist_guest';

function userWishlistKey(uid: string): string {
  return `nafasat_wishlist_user_${uid}`;
}

function loadLocalWishlist(key: string): string[] {
  try {
    const saved = localStorage.getItem(key);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed)
      ? Array.from(
          new Set(
            parsed.filter(
              (id): id is string => typeof id === 'string' && id.trim().length > 0
            )
          )
        ).slice(0, 200)
      : [];
  } catch {
    return [];
  }
}

function saveLocalWishlist(key: string, productIds: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(productIds.slice(0, 200)));
  } catch {
    // Local persistence is best-effort; Firestore remains the signed-in source of truth.
  }
}

export const WishlistProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAuth();
  const uid = currentUser?.uid || null;
  const [wishlist, setWishlist] = useState<string[]>(() =>
    loadLocalWishlist(GUEST_WISHLIST_KEY)
  );

  // Each signed-in account gets a separate local cache and Firestore document.
  // Guest data is intentionally not merged into another customer's account.
  useEffect(() => {
    let active = true;

    if (!uid) {
      setWishlist(loadLocalWishlist(GUEST_WISHLIST_KEY));
      return () => {
        active = false;
      };
    }

    const storageKey = userWishlistKey(uid);
    const localForThisUser = loadLocalWishlist(storageKey);
    setWishlist(localForThisUser);

    (async () => {
      try {
        const remote = await getUserWishlist(uid);
        if (!active) return;

        // Re-read after the network request so a click made while sync was pending is retained.
        const latestLocal = loadLocalWishlist(storageKey);
        const merged = Array.from(new Set([...remote, ...latestLocal])).slice(0, 200);
        setWishlist(merged);
        saveLocalWishlist(storageKey, merged);

        if (JSON.stringify(merged) !== JSON.stringify(remote)) {
          await saveUserWishlist(uid, merged);
        }
      } catch {
        // Keep the account-scoped local cache available when offline.
      }
    })();

    return () => {
      active = false;
    };
  }, [uid]);

  const toggleWishlist = (productId: string) => {
    if (!productId.trim()) return;

    const next = wishlist.includes(productId)
      ? wishlist.filter((id) => id !== productId)
      : [...wishlist, productId].slice(0, 200);

    setWishlist(next);
    const storageKey = uid ? userWishlistKey(uid) : GUEST_WISHLIST_KEY;
    saveLocalWishlist(storageKey, next);

    if (uid) {
      saveUserWishlist(uid, next).catch(() => {
        // Account-scoped local storage retains the change if the network is unavailable.
      });
    }
  };

  const isInWishlist = (productId: string) => wishlist.includes(productId);

  return (
    <WishlistContext.Provider
      value={{
        wishlist,
        toggleWishlist,
        isInWishlist,
        wishlistCount: wishlist.length,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
};

export const useWishlist = () => {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return context;
};
