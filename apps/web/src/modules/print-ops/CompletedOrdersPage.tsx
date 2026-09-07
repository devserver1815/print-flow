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
          <span className="font-mono font-bold text-teal-700 block">
            {row.orderNumber}
          </span>
          {row.trackingCode && (
            <span className="text-[10px] text-slate-400 font-mono">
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
          <p className="font-bold text-slate-900 leading-snug">
            {row.jobTitle}
          </p>
          <span className="text-xs text-slate-500 font-medium">
            {row.paperType || 'कागज विवरण छैन'}
          </span>
        </div>
      ),
    },
    {
      header: t.orders.customerName,
      accessor: (row) => (
        <div>
          <p className="font-semibold text-slate-800">
            {row.customerName}
          </p>
          <p className="text-xs text-slate-400">{row.phone || 'सम्पर्क नभएको'}</p>
        </div>
      ),
    },
    {
      header: t.orders.quantity,
      accessor: (row) => (
        <span className="font-bold text-slate-700">
          {toNepaliDigits(row.quantity)} थान
        </span>
      ),
    },
    {
      header: t.orders.totalPrice,
      accessor: (row) => (
        <span className="font-black text-slate-900">
          {formatNepaliCurrency(row.totalPrice)}
        </span>
      ),
    },
    {
      header: 'डेलिभरी मिति',
      accessor: (row) => (
        <span className="text-xs text-slate-600 font-medium flex items-center gap-1">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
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
        <Card className="p-4 border border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">कुल सम्पन्न अर्डरहरू</p>
            <h3 className="text-2xl font-black text-slate-900 mt-1">
              {toNepaliDigits(completedOrders.length)}
            </h3>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
            <Archive className="w-5 h-5" />
          </div>
        </Card>

        <Card className="p-4 border border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">सम्पन्न अर्डरहरूको कुल कारोबार</p>
            <h3 className="text-2xl font-black text-teal-700 mt-1">
              {formatNepaliCurrency(totalValue)}
            </h3>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
        </Card>

        <Card className="p-4 border border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-500">डेलिभरी दर</p>
            <h3 className="text-2xl font-black text-emerald-600 mt-1">
              १००% सम्पन्न
            </h3>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
            <FileCheck className="w-5 h-5" />
          </div>
        </Card>
      </div>

      {/* Search & Table Card */}
      <Card className="border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.completedOrders.searchPlaceholder}
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 placeholder:font-normal hover:bg-slate-50 hover:border-slate-300 focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600 shadow-xs transition-all"
            />
          </div>

          <p className="text-xs text-slate-500">
            जम्मा <strong>{toNepaliDigits(filteredOrders.length)}</strong> वटा सम्पन्न अर्डर भेटिए
          </p>
        </div>

        <Table<JobOrder>
          columns={columns}
          data={filteredOrders}
          keyExtractor={(row) => row.id}
          loading={isLoading}
          emptyMessage="कुनै पनि सम्पन्न अर्डर फेला परेन।"
        />
      </Card>
    </div>
  );
};
