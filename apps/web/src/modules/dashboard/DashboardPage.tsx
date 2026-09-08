import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  ClipboardPlus,
  UserPlus,
  Building2,
  Package,
  Kanban,
  FileSpreadsheet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { Table, Column } from '../../components/Table';
import { t, toNepaliDigits, formatNepaliCurrency } from '../../locales/i18n';
import { DeadlineOrders } from './DeadlineOrders';
import { DashboardCharts } from './DashboardCharts';
import { useAuth } from '../../context/AuthContext';
import { api, JobOrder } from '../../services/api';

export const DashboardPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { data: orders = [], isLoading: loadingOrders, isError: ordersError, refetch: refetchOrders } = useQuery({
    queryKey: ['orders'],
    queryFn: api.getOrders,
  });

  const stageBadgeVariant = (stage: string) => {
    switch (stage) {
      case 'नयाँ':
        return 'blue';
      case 'डिजाइन':
        return 'purple';
      case 'प्लेट':
        return 'amber';
      case 'छपाई':
        return 'teal';
      case 'फिनिसिङ':
        return 'slate';
      case 'सम्पन्न':
        return 'emerald';
      default:
        return 'slate';
    }
  };

  const columns: Column<JobOrder>[] = [
    {
      header: t.orders.orderNumber,
      accessor: (row) => (
        <Link
          to={`/order-status/${encodeURIComponent(row.orderNumber)}`}
          className="font-mono font-bold text-stone-950 hover:text-stone-700 hover:underline"
          title="अर्डर स्थिति तथा टाइमलाइन हेर्नुहोस्"
        >
          {row.orderNumber}
        </Link>
      ),
    },
    {
      header: t.orders.jobTitle,
      accessor: (row) => (
        <div>
          <p className="font-bold text-stone-900">{row.jobTitle}</p>
          <p className="text-xs text-stone-500">{row.paperType}</p>
        </div>
      ),
    },
    {
      header: t.orders.customerName,
      accessor: (row) => (
        <div>
          <p className="font-medium text-stone-800">{row.customerName}</p>
          <p className="text-xs text-stone-400">{row.phone}</p>
        </div>
      ),
    },
    {
      header: t.orders.quantity,
      accessor: (row) => (
        <span className="font-semibold text-stone-800">{toNepaliDigits(row.quantity)} थान</span>
      ),
    },
    {
      header: t.orders.totalPrice,
      accessor: (row) => (
        <span className="font-bold text-stone-950 font-mono">
          {formatNepaliCurrency(row.totalPrice)}
        </span>
      ),
    },
    {
      header: t.orders.stage,
      accessor: (row) => (
        <Badge variant={stageBadgeVariant(row.stage)}>{row.stage}</Badge>
      ),
    },
    {
      header: t.orders.deliveryDate,
      accessor: (row) => (
        <span className="text-xs text-stone-500 font-medium">
          {toNepaliDigits(row.deliveryDate)}
        </span>
      ),
    },
  ];

  const quickLinks = [
    {
      title: 'नयाँ अर्डर दर्ता',
      desc: 'छपाई तथा सामान अर्डर',
      to: '/orders/new',
      icon: ClipboardPlus,
    },
    {
      title: 'नयाँ कर्मचारी',
      desc: 'कर्मचारी तथा स्टाफ प्रविष्टि',
      to: '/employees',
      icon: UserPlus,
    },
    {
      title: 'नयाँ ग्राहक दर्ता',
      desc: 'पार्टी, फर्म वा प्रकाशक',
      to: '/clients',
      icon: Building2,
    },
    {
      title: 'कागज स्टक थप',
      desc: 'कागज मौज्दात प्रविष्टि',
      to: '/inventory',
      icon: Package,
    },
    {
      title: 'उत्पादन म्याप',
      desc: '२x२ कानबान कार्यप्रवाह',
      to: '/production-map',
      icon: Kanban,
    },
    {
      title: 'नयाँ बिलिङ / लेखा',
      desc: '१३% भ्याट बीजक व्यवस्थापन',
      to: '/accounting',
      icon: FileSpreadsheet,
    },
  ];

  if (ordersError) return <Card><p role="alert">{t.rearrangement.error}</p><Button onClick={() => refetchOrders()}>{t.common.refresh}</Button></Card>;
  return (
    <div className="space-y-6">
      <PageHeader
        title={t.dashboard.title}
        subtitle={t.app.tagline}

      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-5">
      <DashboardCharts orders={orders} loading={loadingOrders} />

      {/* Recent Orders Section */}
      <Card
        title={t.dashboard.recentOrders}
        subtitle="हालै दर्ता भएका छापाखाना अर्डरहरूको संक्षिप्त तालिका"
        action={
          <Link
            to="/orders"
            className="text-xs font-bold text-stone-900 hover:text-stone-700 flex items-center gap-1.5 hover:underline"
          >
            <span>सबै अर्डर हेर्नुहोस्</span>
            <ArrowRight size={14} />
          </Link>
        }
      >
        <Table
          columns={columns}
          data={orders.slice(0, 5)}
          keyExtractor={(r) => r.id}
          loading={loadingOrders}
        />
      </Card>

      </div>
      <aside className="min-w-0 space-y-5">
        <Card title={t.rearrangement.quick} subtitle={t.rearrangement.quickNote} className="border-amber-200 bg-amber-50/40">
          <nav className="space-y-2" aria-label={t.rearrangement.quick}>
            {quickLinks.filter(item => hasPermission(({ '/orders/new': 'orders.create', '/employees': 'setup.manage', '/clients': 'customers.manage', '/inventory': 'inventory.manage', '/production-map': 'production.map', '/accounting': 'accounting.manage' } as Record<string, string>)[item.to])).map(item => <Link key={item.to} to={item.to} className="flex items-center gap-3 rounded-none border border-stone-200 bg-white p-3 text-sm font-bold hover:border-amber-400 hover:bg-amber-100 transition-colors"><item.icon size={18} className="shrink-0 text-amber-700" /><span className="flex-1">{item.title}</span><ArrowUpRight size={14} /></Link>)}
          </nav>
        </Card>
        <DeadlineOrders orders={orders} loading={loadingOrders} />
      </aside>
      </div>
    </div>
  );
};
