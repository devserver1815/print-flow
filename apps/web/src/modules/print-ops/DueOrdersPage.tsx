import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  CircleAlert,
  CalendarClock,
  ListFilter,
  ArrowRight,
  Search,
  User,
  Clock,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { Table, Column } from '../../components/Table';
import { api, JobOrder } from '../../services/api';
import { t, toNepaliDigits, formatNepaliCurrency } from '../../locales/i18n';
import { getDueTiming, DueCategory } from '../../utils/dueTiming';

export const DueOrdersPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<DueCategory | 'all'>('all');

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: api.getOrders,
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) =>
      api.updateOrderStatus(id, stage),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });

  // Only active (non-completed) orders
  const activeOrders = orders.filter((o) => o.stage !== 'सम्पन्न');

  // Sort by due date urgency
  const sortedOrders = [...activeOrders].sort((a, b) => {
    if (!a.deliveryDate) return 1;
    if (!b.deliveryDate) return -1;
    return new Date(a.deliveryDate).getTime() - new Date(b.deliveryDate).getTime();
  });

  // Count summaries
  const counts = activeOrders.reduce(
    (acc, order) => {
      const timing = getDueTiming(order.deliveryDate);
      acc[timing.category] = (acc[timing.category] || 0) + 1;
      return acc;
    },
    { overdue: 0, today: 0, soon: 0, scheduled: 0, unscheduled: 0 } as Record<DueCategory, number>
  );

  const filteredOrders = sortedOrders.filter((order) => {
    const timing = getDueTiming(order.deliveryDate);
    const matchesFilter = selectedFilter === 'all' || timing.category === selectedFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      order.jobTitle.toLowerCase().includes(q) ||
      order.customerName.toLowerCase().includes(q) ||
      order.orderNumber.toLowerCase().includes(q);
    return matchesFilter && matchesSearch;
  });

  const getNextStage = (current: string) => {
    switch (current) {
      case 'नयाँ':
        return 'डिजाइन';
      case 'डिजाइन':
        return 'प्लेट';
      case 'प्लेट':
        return 'छपाई';
      case 'छपाई':
        return 'फिनिसिङ';
      case 'फिनिसिङ':
        return 'सम्पन्न';
      default:
        return null;
    }
  };

  const columns: Column<JobOrder>[] = [
    {
      header: t.orders.orderNumber,
      accessor: (row) => (
        <div>
          <span className="font-mono font-bold text-teal-700 block">
            {row.orderNumber}
          </span>
          <span className="text-[10px] text-slate-400 font-mono">
            {row.trackingCode || ''}
          </span>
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
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
            <User className="w-3.5 h-3.5 text-slate-400" />
            <span>{row.customerName}</span>
          </div>
        </div>
      ),
    },
    {
      header: 'हालको विभाग / चरण',
      accessor: (row) => (
        <div className="flex items-center gap-2">
          <Badge variant="slate">{row.stage}</Badge>
          {row.priority === 'urgent' && <Badge variant="rose">अति जरुरी</Badge>}
          {row.priority === 'rush' && <Badge variant="amber">छिटो</Badge>}
        </div>
      ),
    },
    {
      header: 'परिमाण / दर',
      accessor: (row) => (
        <div>
          <p className="font-bold text-slate-800">
            {toNepaliDigits(row.quantity)} थान
          </p>
          <p className="text-xs text-slate-500">
            {formatNepaliCurrency(row.totalPrice)}
          </p>
        </div>
      ),
    },
    {
      header: t.newOrder.dueDate,
      accessor: (row) => (
        <span className="text-xs font-mono font-medium text-slate-700">
          {toNepaliDigits(row.deliveryDate || '—')}
        </span>
      ),
    },
    {
      header: 'बाँकी समय / स्थिति',
      accessor: (row) => {
        const timing = getDueTiming(row.deliveryDate);
        return (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border ${timing.surface}`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{timing.label}</span>
          </span>
        );
      },
    },
    {
      header: t.common.action,
      accessor: (row) => {
        const next = getNextStage(row.stage);
        return next ? (
          <Button
            variant="outline"
            size="sm"
            className="text-xs border-teal-600 text-teal-700 hover:bg-teal-50"
            disabled={updateStatusMutation.isPending}
            onClick={() => updateStatusMutation.mutate({ id: row.id, stage: next })}
          >
            <span>{next}</span>
            <ArrowRight className="w-3 h-3 ml-1" />
          </Button>
        ) : null;
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.dueOrders.title}
        subtitle={t.dueOrders.subtitle}
      />

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Overdue Card */}
        <button
          type="button"
          onClick={() => setSelectedFilter(selectedFilter === 'overdue' ? 'all' : 'overdue')}
          className="text-left"
        >
          <Card
            className={`p-4 border transition-all ${
              selectedFilter === 'overdue'
                ? 'ring-2 ring-rose-500 border-rose-500'
                : 'border-slate-200'
            } bg-rose-50/60`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-rose-800">
                {t.dueOrders.overdue}
              </span>
              <CircleAlert className="w-4 h-4 text-rose-600" />
            </div>
            <h3 className="text-2xl font-black text-rose-700 mt-2">
              {toNepaliDigits(counts.overdue)}
            </h3>
            <p className="text-[11px] text-rose-600 mt-0.5">समय नाघेका अर्डरहरू</p>
          </Card>
        </button>

        {/* Due Today Card */}
        <button
          type="button"
          onClick={() => setSelectedFilter(selectedFilter === 'today' ? 'all' : 'today')}
          className="text-left"
        >
          <Card
            className={`p-4 border transition-all ${
              selectedFilter === 'today'
                ? 'ring-2 ring-amber-500 border-amber-500'
                : 'border-slate-200'
            } bg-amber-50/60`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-800">
                {t.dueOrders.today}
              </span>
              <CalendarClock className="w-4 h-4 text-amber-600" />
            </div>
            <h3 className="text-2xl font-black text-amber-800 mt-2">
              {toNepaliDigits(counts.today)}
            </h3>
            <p className="text-[11px] text-amber-700 mt-0.5">आजै बुझाउनुपर्ने</p>
          </Card>
        </button>

        {/* Soon (2 days) Card */}
        <button
          type="button"
          onClick={() => setSelectedFilter(selectedFilter === 'soon' ? 'all' : 'soon')}
          className="text-left"
        >
          <Card
            className={`p-4 border transition-all ${
              selectedFilter === 'soon'
                ? 'ring-2 ring-teal-500 border-teal-500'
                : 'border-slate-200'
            } bg-teal-50/60`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-teal-800">
                {t.dueOrders.next2Days}
              </span>
              <CalendarDays className="w-4 h-4 text-teal-600" />
            </div>
            <h3 className="text-2xl font-black text-teal-700 mt-2">
              {toNepaliDigits(counts.soon)}
            </h3>
            <p className="text-[11px] text-teal-600 mt-0.5">नजिकिएका अर्डरहरू</p>
          </Card>
        </button>

        {/* Scheduled Card */}
        <button
          type="button"
          onClick={() => setSelectedFilter(selectedFilter === 'scheduled' ? 'all' : 'scheduled')}
          className="text-left"
        >
          <Card
            className={`p-4 border transition-all ${
              selectedFilter === 'scheduled'
                ? 'ring-2 ring-slate-500 border-slate-500'
                : 'border-slate-200'
            } bg-slate-50`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                {t.dueOrders.scheduled}
              </span>
              <ListFilter className="w-4 h-4 text-slate-500" />
            </div>
            <h3 className="text-2xl font-black text-slate-800 mt-2">
              {toNepaliDigits(counts.scheduled)}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">समयमै तालिकाबद्ध</p>
          </Card>
        </button>
      </div>

      {/* Main Table Card */}
      <Card className="p-5 border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="अर्डर नं., काम वा ग्राहकबाट खोज्नुहोस्..."
              className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 placeholder:font-normal hover:bg-slate-50 hover:border-slate-300 focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600 shadow-xs transition-all"
            />
          </div>

          <div className="flex items-center gap-2">
            {selectedFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedFilter('all')}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                फिल्टर हटाउनुहोस्
              </button>
            )}
            <p className="text-xs text-slate-500">
              देखाउँदै: <strong>{toNepaliDigits(filteredOrders.length)}</strong> वटा अर्डर
            </p>
          </div>
        </div>

        <Table<JobOrder>
          columns={columns}
          data={filteredOrders}
          keyExtractor={(row) => row.id}
          loading={isLoading}
          emptyMessage="यो फिल्टरमा कुनै पनि सक्रिय अर्डर फेला परेन।"
        />
      </Card>
    </div>
  );
};
