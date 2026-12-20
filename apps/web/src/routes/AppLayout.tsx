import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '../components/Sidebar';
import { Navbar } from '../components/Navbar';
import { NotificationPermissionPrompt } from '../components/NotificationPermissionPrompt';

export const AppLayout: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#f8f8f6]">
      {/* Persistent Left Sidebar (desktop) / Drawer (mobile) */}
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div data-app-workspace className="flex-1 flex flex-col min-w-0 transition-[filter] duration-150">
        <Navbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 p-3 sm:p-5 lg:p-6 w-full min-w-0">
          <Outlet />
        </main>
      </div>
      <NotificationPermissionPrompt />
    </div>
  );
};
