import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@shared/context/AuthContext';
import { firebaseConfigStatus, isFirebaseConfigured } from '@shared/lib/firebase';
import {
  archiveProductAdmin,
  createProductAdmin,
  deleteProductSafelyAdmin,
  fetchAllProductsAdmin,
  updateProductAdmin,
  type ProductAdminCreateInput,
  type ProductAdminUpdateInput,
} from '@shared/services/catalogService';
import type { Product } from '@shared/types';

interface CatalogContextValue {
  products: Product[];
  isLoading: boolean;
  error: string | null;
  isConfigured: boolean;
  refreshCatalog: () => Promise<void>;
  createProduct: (input: ProductAdminCreateInput) => Promise<Product>;
  updateProduct: (dbId: string, updates: ProductAdminUpdateInput) => Promise<Product>;
  archiveProduct: (dbId: string, isArchived: boolean) => Promise<Product>;
  removeProductSafely: (dbId: string) => Promise<'archived' | 'deleted'>;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(isFirebaseConfigured);
  const [error, setError] = useState<string | null>(
    isFirebaseConfigured
      ? null
      : (firebaseConfigStatus.reason ?? 'Firebase is not configured in .env.local.')
  );

  const refreshCatalog = useCallback(async () => {
    if (!isFirebaseConfigured || !isAdmin) {
      setProducts([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const rows = await fetchAllProductsAdmin();
      setProducts(rows);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load products from Cloud Firestore.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  const createProduct = async (input: ProductAdminCreateInput): Promise<Product> => {
    const created = await createProductAdmin(input);
    await refreshCatalog();
    return created;
  };

  const updateProduct = async (
    dbId: string,
    updates: ProductAdminUpdateInput
  ): Promise<Product> => {
    const updated = await updateProductAdmin(dbId, updates);
    await refreshCatalog();
    return updated;
  };

  const archiveProduct = async (dbId: string, isArchived: boolean): Promise<Product> => {
    const updated = await archiveProductAdmin(dbId, isArchived);
    await refreshCatalog();
    return updated;
  };

  const removeProductSafely = async (dbId: string): Promise<'archived' | 'deleted'> => {
    const outcome = await deleteProductSafelyAdmin(dbId);
    await refreshCatalog();
    return outcome;
  };

  return (
    <CatalogContext.Provider
      value={{
        products,
        isLoading,
        error,
        isConfigured: isFirebaseConfigured,
        refreshCatalog,
        createProduct,
        updateProduct,
        archiveProduct,
        removeProductSafely,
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
