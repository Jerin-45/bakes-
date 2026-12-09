import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { firebaseConfigStatus, isFirebaseConfigured } from '@shared/lib/firebase';
import { fetchActiveProducts } from '@shared/services/catalogService';
import type { Product } from '@shared/types';

interface CatalogContextValue {
  products: Product[];
  isLoading: boolean;
  error: string | null;
  isConfigured: boolean;
  refreshCatalog: () => Promise<void>;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(isFirebaseConfigured);
  const [error, setError] = useState<string | null>(
    isFirebaseConfigured
      ? null
      : (firebaseConfigStatus.reason ??
          'Firebase is not configured yet. Add VITE_FIREBASE_* keys to .env.local and run the Firestore seed script.')
  );

  const refreshCatalog = useCallback(async () => {
    if (!isFirebaseConfigured) {
      setProducts([]);
      setIsLoading(false);
      setError(
        firebaseConfigStatus.reason ??
          'Firebase is not configured yet. Add VITE_FIREBASE_* keys to .env.local and run the Firestore seed script.'
      );
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const rows = await fetchActiveProducts();
      setProducts(rows);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load products from Cloud Firestore.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  return (
    <CatalogContext.Provider
      value={{
        products,
        isLoading,
        error,
        isConfigured: isFirebaseConfigured,
        refreshCatalog,
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error('useCatalog must be used within CatalogProvider');
  }
  return ctx;
}
