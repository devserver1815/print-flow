import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Kanban,
  ClipboardPlus,
  ListChecks,
  CalendarClock,
  Archive,
  Package,
  FileSpreadsheet,
  Building2,
  Settings,
  PrinterIcon,
} from 'lucide-react';
import { t } from '../locales/i18n';
import { useAuth } from '../context/AuthContext';

export const Sidebar: React.FC = () => {
  const { hasPermission } = useAuth();

  const allNavItems = [
    { to: '/', label: t.nav.dashboard, icon: LayoutDashboard, permission: 'dashboard.view' },
    { to: '/production-map', label: t.nav.productionMap, icon: Kanban, permission: 'production.map' },
    { to: '/orders/new', label: t.nav.newOrder, icon: ClipboardPlus, permission: 'orders.create' },
    { to: '/orders', label: t.nav.allOrders || t.nav.orders, icon: ListChecks, permission: 'orders.view' },
    { to: '/due', label: t.nav.dueOrders, icon: CalendarClock, permission: 'orders.due' },
    { to: '/completed-orders', label: t.nav.completedOrders, icon: Archive, permission: 'orders.completed' },
    { to: '/clients', label: t.nav.clients, icon: Building2, permission: 'customers.manage' },
    { to: '/inventory', label: t.nav.inventory, icon: Package, permission: 'inventory.manage' },
    { to: '/accounting', label: t.nav.accounting, icon: FileSpreadsheet, permission: 'accounting.manage' },
    { to: '/setup', label: t.nav.setup, icon: Settings, permission: 'setup.manage' },
  ];

  // Tailored interface: only show items the user is permitted to access
  const visibleNavItems = allNavItems.filter((item) => hasPermission(item.permission));

  return (
    <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col shrink-0 h-screen sticky top-0 border-r border-slate-800 z-30 shadow-lg">
      {/* Brand Header */}
      <div className="h-16 flex items-center gap-3 px-6 border-b border-slate-800/80 bg-slate-950/40 shrink-0">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-500 to-emerald-400 flex items-center justify-center text-white shadow-lg shadow-teal-500/20">
          <PrinterIcon size={22} className="animate-pulse" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-white leading-tight">
            {t.app.name}
          </h2>
          <span className="text-[10px] uppercase font-semibold text-teal-400 tracking-wider">
            प्रेस व्यवस्थापन
          </span>
        </div>
      </div>

      {/* Navigation Links - Scrollable internally if needed */}
      <nav className="flex-1 px-3 py-6 space-y-1.5 overflow-y-auto">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }: { isActive: boolean }) =>
                `flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-md shadow-teal-900/30 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                }`
              }
            >
              <Icon size={19} className="shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Footer Info */}
      <div className="p-4 mx-3 mb-4 rounded-xl bg-slate-800/50 border border-slate-800 text-xs text-slate-400 shrink-0">
        <p className="font-semibold text-slate-200">{t.app.fullName}</p>
        <p className="mt-1 text-[11px] text-teal-400 font-mono">{t.app.version}</p>
      </div>
    </aside>
  );
};
