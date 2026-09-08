import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  Search,
  CheckCircle2,
  Calendar,
  Layers,
  FileCheck,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { Table, Column } from '../../components/Table';
import { TableToolbar } from '../../components/TableToolbar';
import { api, JobOrder } from '../../services/api';
import { t, toNepaliDigits, formatNepaliCurrency } from '../../locales/i18n';

export const CompletedOrdersPage: React.FC = () => {
  const [search, setSearch] = useState('');

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: api.getOrders,
  });

  const completedOrders = orders.filter(
    (o) => o.stage === 'सम्पन्न' || o.status === 'completed'
  );

  const filteredOrders = completedOrders.filter((order) => {
    const q = search.toLowerCase();
    return (
      order.jobTitle.toLowerCase().includes(q) ||
      order.customerName.toLowerCase().includes(q) ||
      order.orderNumber.toLowerCase().includes(q)
    );
  });

  const totalValue = completedOrders.reduce((sum, o) => sum + Number(o.totalPrice || 0), 0);

  const columns: Column<JobOrder>[] = [
    {
      header: t.orders.orderNumber,
      accessor: (row) => (
        <div>
          <Link
            to={`/order-status/${row.orderNumber}`}
            className="font-mono font-bold text-stone-900 hover:text-stone-700 hover:underline block"
            title="अर्डर स्थिति हेर्नुहोस्"
          >
            {row.orderNumber}
          </Link>
          {row.trackingCode && (
            <span className="text-[10px] text-stone-400 font-mono">
              {row.trackingCode}
            </span>
          )}
        </div>
      ),
    },
    {
      header: t.orders.jobTitle,
      accessor: (row) => (
        <div>
          <p className="font-bold text-stone-900 leading-snug">
            {row.jobTitle}
          </p>
          <span className="text-xs text-stone-500 font-medium">
            {row.paperType || 'कागज विवरण छैन'}
          </span>
        </div>
      ),
    },
    {
      header: t.orders.customerName,
      accessor: (row) => (
        <div>
          <p className="font-semibold text-stone-800">
            {row.customerName}
          </p>
          <p className="text-xs text-stone-400">{row.phone || 'सम्पर्क नभएको'}</p>
        </div>
      ),
    },
    {
      header: t.orders.quantity,
      accessor: (row) => (
        <span className="font-bold text-stone-700 font-mono">
          {toNepaliDigits(row.quantity)} थान
        </span>
      ),
    },
    {
      header: t.orders.totalPrice,
      accessor: (row) => (
        <span className="font-black text-stone-900 font-mono">
          {formatNepaliCurrency(row.totalPrice)}
        </span>
      ),
    },
    {
      header: 'डेलिभरी मिति',
      accessor: (row) => (
        <span className="text-xs text-stone-600 font-medium flex items-center gap-1">
          <Calendar className="w-3.5 h-3.5 text-stone-400" />
          {toNepaliDigits(row.deliveryDate || row.createdAt?.split('T')[0] || '')}
        </span>
      ),
    },
    {
      header: t.common.status,
      accessor: () => (
        <Badge variant="emerald">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          सम्पन्न
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.completedOrders.title}
        subtitle={t.completedOrders.subtitle}
      />

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 border border-stone-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-stone-500">कुल सम्पन्न अर्डरहरू</p>
            <h3 className="text-2xl font-black text-stone-950 font-mono mt-1">
              {toNepaliDigits(completedOrders.length)}
            </h3>
          </div>
          <div className="w-10 h-10 rounded-none bg-stone-100 text-stone-700 border border-stone-200 flex items-center justify-center">
            <Archive className="w-5 h-5" />
          </div>
        </Card>

        <Card className="p-4 border border-stone-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-stone-500">सम्पन्न अर्डरहरूको कुल कारोबार</p>
            <h3 className="text-2xl font-black text-stone-950 font-mono mt-1">
              {formatNepaliCurrency(totalValue)}
            </h3>
          </div>
          <div className="w-10 h-10 rounded-none bg-stone-100 text-stone-700 border border-stone-200 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
        </Card>

        <Card className="p-4 border border-stone-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-stone-500">डेलिभरी दर</p>
            <h3 className="text-2xl font-black text-emerald-700 font-mono mt-1">
              १००% सम्पन्न
            </h3>
          </div>
          <div className="w-10 h-10 rounded-none bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
            <FileCheck className="w-5 h-5" />
          </div>
        </Card>
      </div>

      <Table<JobOrder>
          columns={columns}
          data={filteredOrders}
          keyExtractor={(row) => row.id}
          loading={isLoading}
          emptyMessage="कुनै पनि सम्पन्न अर्डर फेला परेन।"
          toolbar={<TableToolbar search={search} setSearch={setSearch} placeholder={t.completedOrders.searchPlaceholder} count={<>जम्मा <strong className="font-mono">{toNepaliDigits(filteredOrders.length)}</strong> सम्पन्न</>} />}
        />
    </div>
  );
};
