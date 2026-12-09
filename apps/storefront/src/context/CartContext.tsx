import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@shared/context/AuthContext';
import { isFirebaseConfigured } from '@shared/lib/firebase';
import {
  clearUserCartItems,
  fetchUserCartItems,
  removeUserCartItem,
  upsertUserCartItem,
} from '@shared/services/cartService';
import type { CartItem } from '@shared/types';

const GUEST_STORAGE_KEY = 'tsf_cart_v1';

interface CartContextValue {
  items: CartItem[];
  totalItems: number;
  isLoading: boolean;
  addItem: (productDbId: string, quantity?: number) => Promise<void>;
  updateQuantity: (productDbId: string, quantity: number) => Promise<void>;
  removeItem: (productDbId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  syncRemoteCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

function readGuestCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>(() => readGuestCart());
  const [isLoading, setIsLoading] = useState(false);

  const syncRemoteCart = useCallback(async () => {
    if (!user || !isFirebaseConfigured) {
      setItems(readGuestCart());
      return;
    }
    setIsLoading(true);
    try {
      const dbItems = await fetchUserCartItems(user.uid);
      const guestItems = readGuestCart();

      if (guestItems.length > 0) {
        const merged = new Map<string, number>();
        for (const item of dbItems) merged.set(item.productId, item.quantity);
        for (const guestItem of guestItems) {
          merged.set(
            guestItem.productId,
            (merged.get(guestItem.productId) ?? 0) + guestItem.quantity
          );
        }

        const mergedList: CartItem[] = [];
        for (const [productId, quantity] of merged.entries()) {
          await upsertUserCartItem(user.uid, productId, quantity);
          mergedList.push({ productId, quantity });
        }
        localStorage.removeItem(GUEST_STORAGE_KEY);
        setItems(mergedList);
      } else {
        setItems(dbItems);
      }
    } catch {
      // Keep local state if Firestore cart query is unavailable
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void syncRemoteCart();
  }, [syncRemoteCart]);

  const persistGuest = (next: CartItem[]) => {
    if (!user) {
      try {
        localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
    }
  };

  const addItem = async (productDbId: string, quantity = 1) => {
    const existing = items.find((item) => item.productId === productDbId);
    const nextQty = (existing?.quantity ?? 0) + Math.max(1, quantity);
    const next = existing
      ? items.map((item) =>
          item.productId === productDbId ? { ...item, quantity: nextQty } : item
        )
      : [...items, { productId: productDbId, quantity: nextQty }];

    setItems(next);
    persistGuest(next);

    if (user && isFirebaseConfigured) {
      await upsertUserCartItem(user.uid, productDbId, nextQty);
    }
  };

  const updateQuantity = async (productDbId: string, quantity: number) => {
    if (quantity <= 0) {
      await removeItem(productDbId);
      return;
    }

    const next = items.map((item) =>
      item.productId === productDbId ? { ...item, quantity } : item
    );
    setItems(next);
    persistGuest(next);

    if (user && isFirebaseConfigured) {
      await upsertUserCartItem(user.uid, productDbId, quantity);
    }
  };

  const removeItem = async (productDbId: string) => {
    const next = items.filter((item) => item.productId !== productDbId);
    setItems(next);
    persistGuest(next);

    if (user && isFirebaseConfigured) {
      await removeUserCartItem(user.uid, productDbId);
    }
  };

  const clearCart = async () => {
    setItems([]);
    localStorage.removeItem(GUEST_STORAGE_KEY);
    if (user && isFirebaseConfigured) {
      await clearUserCartItems(user.uid);
    }
  };

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        totalItems,
        isLoading,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        syncRemoteCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
