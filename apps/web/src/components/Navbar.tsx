import React, { useState } from 'react';
import { Bell, Search, Activity, ChevronDown, LogOut, User, ShieldCheck } from 'lucide-react';
import { t } from '../locales/i18n';
import { useAuth } from '../context/AuthContext';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const roleLabels: Record<string, { label: string; dept: string; tone: string }> = {
    admin: { label: 'प्रशासक (Admin)', dept: 'सम्पूर्ण प्रणाली नियन्त्रण', tone: 'bg-slate-800 text-white' },
    design: { label: 'डिजाइनर (Design)', dept: 'डिजाइन तथा सीटीपी शाखा', tone: 'bg-purple-700 text-white' },
    print: { label: 'मेसिन अपरेटर (Print)', dept: 'अफसेट छपाई प्रेस', tone: 'bg-teal-700 text-white' },
    post_print: { label: 'फिनिसर / बाइन्डर (Post-Print)', dept: 'बाइन्डिङ तथा कटर', tone: 'bg-amber-700 text-white' },
    delivery: { label: 'डेलिभरी अधिकृत (Delivery)', dept: 'वितरण तथा डिस्प्याच', tone: 'bg-emerald-700 text-white' },
    accounting: { label: 'लेखापाल (Accountant)', dept: 'बिलिङ तथा वित्तीय शाखा', tone: 'bg-sky-700 text-white' },
  };

  const userRole = user?.role || 'admin';
  const roleInfo = roleLabels[userRole] || roleLabels.admin;

  return (
    <header className="h-16 bg-white border-b border-stone-200 px-6 flex items-center justify-between sticky top-0 z-20 shadow-xs">
      {/* Search Bar */}
      <div className="flex items-center gap-3 w-80">
        <div className="relative w-full">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
          />
          <input
            type="text"
            placeholder={t.common.search}
            className="w-full pl-9 pr-12 py-1.5 text-xs bg-stone-50/80 border border-stone-200 rounded-none focus:outline-none focus:ring-2 focus:ring-stone-900/10 focus:border-stone-900 focus:bg-white transition-all text-stone-900 font-medium placeholder:text-stone-400"
          />
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono font-bold text-stone-400 bg-stone-100 border border-stone-200 px-1.5 py-0.5 rounded pointer-events-none">
            ⌘K
          </span>
        </div>
      </div>

      {/* Right Controls: Online Status, Notifications, Authenticated User Menu */}
      <div className="flex items-center gap-4">
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-700">
          <Activity size={14} className="animate-pulse text-emerald-600" />
          <span>{t.nav.systemStatus}: अनलाइन</span>
        </div>

        <button className="p-2 text-stone-500 hover:text-stone-800 hover:bg-stone-100 rounded-none transition-colors relative">
          <Bell size={18} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white"></span>
        </button>

        {/* Authenticated User Menu (No simulation dropdown) */}
        <div className="relative pl-3 border-l border-stone-200">
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="flex items-center gap-2.5 p-1.5 rounded-none hover:bg-stone-100 transition-all border border-stone-200 shadow-xs group"
          >
            <div className="w-8 h-8 rounded-none bg-stone-900 text-white flex items-center justify-center font-bold text-xs">
              {user?.nameNepali ? user.nameNepali.charAt(0) : <User size={16} />}
            </div>
            <div className="text-left hidden md:block">
              <p className="text-xs font-bold text-stone-900 leading-tight">
                {user?.nameNepali || 'प्रशासक'}
              </p>
              <p className="text-[10px] text-stone-500 font-semibold">{roleInfo.label}</p>
            </div>
            <ChevronDown size={14} className="text-stone-400 ml-1 group-hover:text-stone-600 transition-colors" />
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-none shadow-xl border border-stone-200 py-2 z-50 animate-fadeIn">
              {/* Profile Details Header */}
              <div className="px-4 py-3 border-b border-stone-100">
                <p className="text-xs font-bold text-stone-900 leading-tight">
                  {user?.nameNepali}
                </p>
                <p className="text-[11px] text-stone-500 mt-0.5 font-mono">
                  {user?.username ? `@${user.username}` : (user?.phone || user?.employeeCode)}
                </p>
                <div className="mt-2 flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-none text-[10px] font-bold bg-stone-100 text-stone-700 border border-stone-200">
                    {roleInfo.label}
                  </span>
                  <span className="text-[10px] text-stone-400 font-mono">
                    {user?.employeeCode}
                  </span>
                </div>
              </div>

              {/* Menu items */}
              <div className="py-1">
                <div className="px-4 py-2 text-[11px] text-stone-500 border-b border-stone-50">
                  शाखा: <strong className="text-stone-700">{user?.department?.nameNepali || roleInfo.dept}</strong>
                </div>

                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    logout();
                  }}
                  className="w-full text-left px-4 py-2.5 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 font-semibold transition-colors"
                >
                  <LogOut className="w-4 h-4 text-rose-500" />
                  <span>प्रणालीबाट बाहिरिनुहोस् (लगआउट)</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
