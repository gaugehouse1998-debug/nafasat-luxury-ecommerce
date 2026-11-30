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

function loadLocalWishlist(): string[] {
  try {
    const saved = localStorage.getItem('nafasat_wishlist');
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

export const WishlistProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAuth();
  const [wishlist, setWishlist] = useState<string[]>(loadLocalWishlist);

  useEffect(() => {
    try {
      localStorage.setItem('nafasat_wishlist', JSON.stringify(wishlist));
    } catch {
      // ignore storage errors
    }
  }, [wishlist]);

  // Sync per-user wishlist from Firestore when authenticated
  useEffect(() => {
    let active = true;
    if (!currentUser?.uid) return;

    (async () => {
      try {
        const remote = await getUserWishlist(currentUser.uid);
        if (!active) return;

        const local = loadLocalWishlist();
        const merged = Array.from(new Set([...remote, ...local])).slice(0, 200);
        setWishlist(merged);
        if (merged.length > remote.length) {
          await saveUserWishlist(currentUser.uid, merged);
        }
      } catch {
        // Non-fatal fallback to local list
      }
    })();

    return () => {
      active = false;
    };
  }, [currentUser?.uid]);

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId].slice(0, 200);

      if (currentUser?.uid) {
        saveUserWishlist(currentUser.uid, next).catch(() => {
          // Non-fatal if offline; localStorage still retains update
        });
      }
      return next;
    });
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
