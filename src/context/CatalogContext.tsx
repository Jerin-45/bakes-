import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { MOCK_PRODUCTS } from '@/data/mockCatalog';
import type { Product } from '@/types';

const STORAGE_KEY = 'tsf_catalog_v2';

interface CatalogContextValue {
  products: Product[];
  updateProduct: (productId: string, updates: Partial<Product>) => void;
  resetCatalog: () => void;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

function loadInitialProducts(): Product[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return MOCK_PRODUCTS;
    const parsed = JSON.parse(saved) as Product[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : MOCK_PRODUCTS;
  } catch {
    return MOCK_PRODUCTS;
  }
}

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>(loadInitialProducts);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }, [products]);

  const updateProduct = (productId: string, updates: Partial<Product>) => {
    setProducts((prev) =>
      prev.map((item) => (item.id === productId ? { ...item, ...updates } : item))
    );
  };

  const resetCatalog = () => {
    setProducts(MOCK_PRODUCTS);
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <CatalogContext.Provider value={{ products, updateProduct, resetCatalog }}>
      {children}
    </CatalogContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error('useCatalog must be used within CatalogProvider');
  }
  return ctx;
}
