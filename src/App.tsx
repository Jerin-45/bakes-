import { MotionConfig } from 'framer-motion';
import { BrowserRouter } from 'react-router-dom';
import { ScrollToTop } from '@/components/common';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { CatalogProvider } from '@/context/CatalogContext';
import { AppRoutes } from '@/routes/AppRoutes';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <CatalogProvider>
          <CartProvider>
            <BrowserRouter>
              <ScrollToTop />
              <AppRoutes />
            </BrowserRouter>
          </CartProvider>
        </CatalogProvider>
      </AuthProvider>
    </MotionConfig>
  );
}

export default App;
