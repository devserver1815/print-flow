import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '../components/Sidebar';
import { Navbar } from '../components/Navbar';
import { NotificationPermissionPrompt } from '../components/NotificationPermissionPrompt';

export const AppLayout: React.FC = () => {
  return (
    <div className="flex min-h-screen bg-[#f8f8f6]">
      {/* Persistent Left Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <div data-app-workspace className="flex-1 flex flex-col min-w-0 transition-[filter] duration-150">
        <Navbar />
        <main className="flex-1 p-4 sm:p-5 lg:p-6 w-full min-w-0">
          <Outlet />
        </main>
      </div>
      <NotificationPermissionPrompt />
    </div>
  );
};
