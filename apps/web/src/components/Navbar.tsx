import React, { useState, useRef, useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Menu, Search, Activity, LogOut, User, ShieldCheck, Settings as SettingsIcon } from 'lucide-react';
import { t } from '../locales/i18n';
import { useAuth } from '../context/AuthContext';
import { Modal } from './Modal';
import { Input } from './Input';
import { Button } from './Button';
import { api } from '../services/api';
import { AnchoredDropdown } from './AnchoredDropdown';
import { NotificationBell } from './NotificationBell';

interface NavbarProps {
  onOpenMobileMenu?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenMobileMenu }) => {
  const { user, logout } = useAuth();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileAnchorRef = useRef<HTMLDivElement>(null);
  const closeProfileMenu = useCallback(() => setShowProfileMenu(false), []);
  const [showPasswordSettings, setShowPasswordSettings] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });
  const passwordMutation = useMutation({ mutationFn: () => api.changePassword(passwordForm.currentPassword, passwordForm.newPassword), onSuccess: () => { setPasswordForm({ currentPassword: '', newPassword: '' }); setShowPasswordSettings(false); } });

  const roleLabels: Record<string, { label: string; dept: string; tone: string }> = {
    admin: { label: 'प्रशासक (Admin)', dept: 'सम्पूर्ण प्रणाली नियन्त्रण', tone: 'bg-slate-800 text-white' },
    design: { label: 'डिजाइनर (Design)', dept: 'डिजाइन तथा सीटीपी शाखा', tone: 'bg-purple-700 text-white' },
    print: { label: 'मेसिन अपरेटर (Print)', dept: 'अफसेट छपाई प्रेस', tone: 'bg-teal-700 text-white' },
    post_print: { label: 'फिनिसर / बाइन्डर (Post-Print)', dept: 'बाइन्डिङ तथा कटर', tone: 'bg-amber-700 text-white' },
    delivery: { label: 'डेलिभरी अधिकृत (Delivery)', dept: 'वितरण तथा डिस्प्याच', tone: 'bg-emerald-700 text-white' },
    accounting: { label: 'लेखापाल (Accountant)', dept: 'बिलिङ तथा वित्तीय शाखा', tone: 'bg-sky-700 text-white' },
  };

  const userRole = user?.role || '';
  const roleInfo = roleLabels[userRole] || { label: userRole, dept: user?.department?.nameNepali || '', tone: 'bg-stone-800 text-white' };

  return (
    <header className="h-16 bg-white border-b border-stone-200 px-3 md:px-6 flex items-center justify-between gap-2 md:gap-4 sticky top-0 z-20 shadow-xs">
      {/* Left: Mobile Menu Toggle + Search Bar */}
      <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-0 max-w-full md:w-80 md:flex-none">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="मेनु खोल्नुहोस्"
          className="md:hidden flex h-10 w-10 shrink-0 items-center justify-center text-stone-600 hover:bg-stone-100 hover:text-stone-900"
        >
          <Menu size={20} />
        </button>
        <div className="relative w-full min-w-0">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
          />
          <input
            type="text"
            placeholder={t.common.search}
            className="w-full pl-9 pr-3 sm:pr-12 py-1.5 text-xs bg-stone-50/80 border border-stone-200 rounded-none focus:outline-none focus:ring-2 focus:ring-stone-900/10 focus:border-stone-900 focus:bg-white transition-all text-stone-900 font-medium placeholder:text-stone-400"
          />
          <span className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono font-bold text-stone-400 bg-stone-100 border border-stone-200 px-1.5 py-0.5 rounded pointer-events-none">
            ⌘K
          </span>
        </div>
      </div>

      {/* Right Controls: Online Status, Notifications, Authenticated User Menu */}
      <div className="flex items-center gap-2 md:gap-4 shrink-0">
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-700">
          <Activity size={14} className="animate-pulse text-emerald-600" />
          <span>{t.nav.systemStatus}: अनलाइन</span>
        </div>

        <NotificationBell />

        {/* Authenticated User Menu (No simulation dropdown) */}
        <div ref={profileAnchorRef} className="relative pl-3 border-l border-stone-200 flex items-center">
          <button
            type="button"
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="w-8 h-8 rounded-full bg-stone-900 text-white flex items-center justify-center font-bold text-xs shadow-xs ring-2 ring-stone-200 hover:ring-stone-400 focus:outline-none transition-all overflow-hidden shrink-0 cursor-pointer"
            title={user?.nameNepali || 'प्रयोगकर्ता प्रोफाइल'}
          >
            {user?.nameNepali ? user.nameNepali.charAt(0) : <User size={16} />}
          </button>

          <AnchoredDropdown anchorRef={profileAnchorRef} open={showProfileMenu} onClose={closeProfileMenu} width={288} maxHeight={300} align="end">
              <div className="min-h-0 flex-1 overflow-y-auto">
                {/* Avatar + identity header */}
                <div className={`px-5 py-4 ${roleInfo.tone}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-white/20 border-2 border-white/40 flex items-center justify-center text-lg font-black text-white shrink-0">
                      {user?.nameNepali ? user.nameNepali.charAt(0) : <User size={20} />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white leading-tight truncate">{user?.nameNepali}</p>
                      <p className="text-[11px] text-white/70 mt-0.5 font-mono truncate">
                        {user?.username ? `@${user.username}` : (user?.phone || user?.employeeCode)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-white/20 border border-white/30 text-[10px] font-bold text-white">
                      {roleInfo.label}
                    </span>
                    <span className="text-[10px] text-white/60 font-mono">{user?.employeeCode}</span>
                  </div>
                </div>

                {/* Department info */}
                <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-100 flex items-center gap-2 text-xs text-stone-600">
                  <ShieldCheck size={13} className="text-stone-400 shrink-0" />
                  <span className="truncate"><span className="text-stone-400">शाखा: </span><strong className="text-stone-700">{user?.department?.nameNepali || roleInfo.dept}</strong></span>
                </div>

                {/* Actions */}
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => { setShowProfileMenu(false); setShowPasswordSettings(true); }}
                    className="w-full text-left px-4 py-3 text-xs text-stone-700 hover:bg-stone-50 flex items-center gap-3 transition-colors"
                  >
                    <span className="w-7 h-7 rounded-full bg-stone-100 flex items-center justify-center shrink-0">
                      <SettingsIcon size={13} className="text-stone-500" />
                    </span>
                    <div>
                      <p className="font-semibold">सेटिङ</p>
                      <p className="text-[10px] text-stone-400 mt-0.5">पासवर्ड परिवर्तन गर्नुहोस्</p>
                    </div>
                  </button>

                  <div className="mx-4 border-t border-stone-100" />

                  <button
                    type="button"
                    onClick={() => { setShowProfileMenu(false); logout(); }}
                    className="w-full text-left px-4 py-3 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-3 transition-colors"
                  >
                    <span className="w-7 h-7 rounded-full bg-rose-50 flex items-center justify-center shrink-0">
                      <LogOut size={13} className="text-rose-500" />
                    </span>
                    <div>
                      <p className="font-semibold">लगआउट</p>
                      <p className="text-[10px] text-rose-400 mt-0.5">प्रणालीबाट बाहिरिनुहोस्</p>
                    </div>
                  </button>
                </div>
              </div>
          </AnchoredDropdown>
        </div>
      </div>
      <Modal isOpen={showPasswordSettings} onClose={() => setShowPasswordSettings(false)} title="सेटिङ — पासवर्ड परिवर्तन">
        <form className="space-y-3.5" onSubmit={(event) => { event.preventDefault(); passwordMutation.mutate(); }}>
          <p className="text-xs text-stone-600">
            तपाईंको खाता सुरक्षित राख्न हालको पासवर्ड प्रविष्ट गरी नयाँ पासवर्ड तय गर्नुहोस्।
          </p>
          <Input type="password" required label="हालको पासवर्ड" value={passwordForm.currentPassword} onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })} placeholder="हालको पासवर्ड राख्नुहोस्" />
          <Input type="password" required minLength={10} label="नयाँ पासवर्ड (कम्तीमा १० अक्षर)" value={passwordForm.newPassword} onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })} placeholder="कम्तीमा १० अक्षर" />
          {passwordMutation.isError && <p className="text-xs text-rose-600 font-medium">{(passwordMutation.error as any)?.message || 'पासवर्ड परिवर्तन गर्न सकिएन'}</p>}
          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowPasswordSettings(false)}>रद्द गर्नुहोस्</Button>
            <Button type="submit" variant="primary" disabled={passwordMutation.isPending}>
              {passwordMutation.isPending ? 'सुरक्षित गर्दै...' : 'सुरक्षित गर्नुहोस्'}
            </Button>
          </div>
        </form>
      </Modal>
    </header>
  );
};
