import { MotionConfig } from 'framer-motion';
import { BrowserRouter } from 'react-router-dom';
import { ScrollToTop } from '@shared/components/common';
import { AuthProvider } from '@shared/context/AuthContext';
import { CatalogProvider } from '@/context/CatalogContext';
import { AppRoutes } from '@/routes/AppRoutes';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <CatalogProvider>
          <BrowserRouter>
            <ScrollToTop />
            <AppRoutes />
          </BrowserRouter>
        </CatalogProvider>
      </AuthProvider>
    </MotionConfig>
  );
}

export default App;
