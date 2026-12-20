import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Kanban,
  ClipboardPlus,
  ListChecks,
  CalendarClock,
  Archive,
  Package,
  Scissors,
  Ruler,
  Building2,
  Settings,
  Printer,
  Users,
  ShieldCheck,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  FileText,
  GitFork,
  X,
} from 'lucide-react';
import { t } from '../locales/i18n';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: React.ElementType;
  permission: string;
  badge?: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen = false, onCloseMobile }) => {
  const { user, hasPermission } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = React.useState(false);

  // Close mobile drawer on route change
  React.useEffect(() => {
    onCloseMobile?.();
  }, [location.pathname]);

  const isItemActive = (itemTo: string, routerActive: boolean) => {
    if (itemTo === '/orders' && location.pathname.startsWith('/orders/new')) {
      return false;
    }
    return routerActive;
  };

  const isDeptUser = user && user.role !== 'admin';

  const dashboardItems: NavItem[] = isDeptUser
    ? [
        { to: '/', label: t.nav.dashboard, icon: LayoutDashboard, permission: 'dashboard.view' },
        { to: '/production-map', label: t.nav.productionMap, icon: Kanban, permission: 'production.map' },
      ]
    : [
        { to: '/', label: t.nav.dashboard, icon: LayoutDashboard, permission: 'dashboard.view' },
        { to: '/board', label: 'विभागीय बोर्डहरू', icon: Kanban, permission: 'dashboard.view' },
        { to: '/production-map', label: t.nav.productionMap, icon: Kanban, permission: 'production.map' },
      ];

  const navSections: NavSection[] = [
    {
      title: 'ड्यासबोर्ड',
      items: dashboardItems,
    },
    {
      title: 'अर्डर तथा उत्पादन',
      items: [
        { to: '/orders/new', label: t.nav.newOrder, icon: ClipboardPlus, permission: 'orders.create', badge: 'नयाँ' },
        { to: '/orders', label: t.nav.allOrders || t.nav.orders, icon: ListChecks, permission: 'orders.view' },
        { to: '/due', label: t.nav.dueOrders, icon: CalendarClock, permission: 'orders.due' },
        { to: '/completed-orders', label: t.nav.completedOrders, icon: Archive, permission: 'orders.completed' },
      ],
    },
    {
      title: 'सञ्चालन तथा व्यवस्थापन',
      items: [
        { to: '/clients', label: t.nav.clients, icon: Building2, permission: 'customers.manage' },
        { to: '/employees', label: t.setup.tabs.staff, icon: Users, permission: 'setup.manage' },
        { to: '/organization', label: 'विभाग तथा भूमिका', icon: Network, permission: 'setup.manage' },
        { to: '/permissions', label: t.rearrangement.permissions, icon: ShieldCheck, permission: 'setup.manage' },
      ],
    },
    {
      title: 'सेटअप तथा मास्टर डाटा',
      items: [
        { to: '/items', label: t.setup.tabs.items, icon: Package, permission: 'inventory.manage' },
        { to: '/setup/finishing', label: t.setup.tabs.finishing, icon: Scissors, permission: 'setup.manage' },
        { to: '/setup/machines', label: t.setup.tabs.machines, icon: Printer, permission: 'setup.manage' },
        { to: '/setup/units', label: t.setup.tabs.units, icon: Ruler, permission: 'setup.manage' },
        { to: '/setup/page-sizes', label: 'कागज / पेज साइज', icon: FileText, permission: 'setup.manage' },
        { to: '/setup/stages', label: 'कार्यप्रवाह चरण ढाँचा', icon: GitFork, permission: 'setup.manage' },
        { to: '/setup/company-info', label: 'कम्पनी विवरण (Metadata)', icon: Building2, permission: 'setup.manage' },
      ],
    },
  ];

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-stone-900/40 md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`${collapsed ? 'md:w-16' : 'md:w-72'} w-72 max-w-[85vw] bg-[#fbfbf9] text-stone-900 flex flex-col shrink-0 h-screen border-r border-stone-200 select-none font-sans transition-[transform,width] duration-200 fixed inset-y-0 left-0 z-50 md:sticky md:top-0 md:z-30 md:translate-x-0 ${
          mobileOpen ? 'translate-x-0 shadow-2xl md:shadow-none' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className={`h-16 flex items-center gap-3 ${collapsed ? 'md:justify-center md:px-2 px-4' : 'px-4'} border-b border-stone-200 bg-white shrink-0`}>
          <div className="w-9 h-9 rounded-none bg-stone-900 text-white flex items-center justify-center shadow-xs">
            <Printer size={18} />
          </div>
          {!collapsed && <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-black tracking-tight text-stone-950 leading-none truncate">
                {t.app.name}
              </h2>
              <span className="text-[9px] font-bold bg-stone-100 text-stone-600 px-1 py-0.2 rounded border border-stone-300">
                प्रेस
              </span>
            </div>
            <p className="text-[10px] font-semibold text-stone-500 tracking-wider truncate mt-0.5">
              छापाखाना व्यवस्थापन प्रणाली
            </p>
          </div>}
          <button type="button" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(value => !value)} className="hidden md:inline-flex p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900">
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <button type="button" aria-label="Close menu" onClick={onCloseMobile} className="md:hidden p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900">
            <X size={18} />
          </button>
        </div>

      {/* Navigation Sections */}
      <nav className="flex-1 px-2.5 py-3 space-y-4 overflow-y-auto">
        {navSections.map((section, sIdx) => {
          const visibleItems = section.items.filter((item) => hasPermission(item.permission));
          if (visibleItems.length === 0) return null;

          return (
            <div key={sIdx} className="space-y-1">
              {!collapsed && <div className="px-2.5 pt-1 pb-1 text-xs font-bold uppercase tracking-wider text-stone-500">
                {section.title}
              </div>}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }: { isActive: boolean }) => {
                        const active = isItemActive(item.to, isActive);
                        return `flex items-center justify-between ${collapsed ? 'justify-center px-2' : 'px-2.5'} py-2.5 rounded-none text-sm transition-all group ${
                          active
                            ? 'bg-stone-900 text-white font-semibold shadow-xs'
                            : 'text-stone-600 hover:text-stone-950 hover:bg-stone-200/60 font-medium'
                        }`;
                      }}
                    >
                      {({ isActive }: { isActive: boolean }) => {
                        const active = isItemActive(item.to, isActive);
                        return (
                          <>
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Icon
                                size={16}
                                className={`shrink-0 transition-colors ${
                                  active ? 'text-white' : 'text-stone-400 group-hover:text-stone-700'
                                }`}
                              />
                              {!collapsed && <span className="truncate">{item.label}</span>}
                            </div>

                            {item.badge && !active && !collapsed && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded font-bold bg-teal-50 text-teal-700 border border-teal-200">
                                {item.badge}
                              </span>
                            )}
                          </>
                        );
                      }}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer / System Status */}
      <div className="p-3 border-t border-stone-200 bg-white shrink-0">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-emerald-200 animate-pulse shrink-0" />
            <span className="font-bold text-[11px] text-stone-800 truncate">
              {t.app.fullName}
            </span>
          </div>
          <span className="font-mono text-[9px] font-bold text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200 shrink-0">
            {t.app.version}
          </span>
        </div>
      </div>
    </aside>
    </>
  );
};
