import { Outlet } from 'react-router-dom';
import { MobileBottomNav } from './MobileBottomNav';
import { StorefrontFooter } from './StorefrontFooter';
import { StorefrontNavbar } from './StorefrontNavbar';

export function StorefrontLayout() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-ivory text-espresso">
      <StorefrontNavbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <StorefrontFooter />
      <MobileBottomNav />
    </div>
  );
}
