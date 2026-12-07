import { MotionConfig } from 'framer-motion';
import { BrowserRouter } from 'react-router-dom';
import { ScrollToTop } from '@/components/common';
import { CartProvider } from '@/context/CartContext';
import { CatalogProvider } from '@/context/CatalogContext';
import { AppRoutes } from '@/routes/AppRoutes';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <CatalogProvider>
        <CartProvider>
          <BrowserRouter>
            <ScrollToTop />
            <AppRoutes />
          </BrowserRouter>
        </CartProvider>
      </CatalogProvider>
    </MotionConfig>
  );
}

export default App;
