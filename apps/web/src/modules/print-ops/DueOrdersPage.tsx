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
          <Link
            to={`/order-status/${encodeURIComponent(row.orderNumber)}`}
            className="font-mono font-bold text-stone-950 hover:underline block"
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
          <div className="flex items-center gap-1.5 text-xs text-stone-500 mt-0.5">
            <User className="w-3.5 h-3.5 text-stone-400" />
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
          <p className="font-bold text-stone-800">
            {toNepaliDigits(row.quantity)} थान
          </p>
          <p className="text-xs text-stone-500 font-mono">
            {formatNepaliCurrency(row.totalPrice)}
          </p>
        </div>
      ),
    },
    {
      header: t.newOrder.dueDate,
      accessor: (row) => (
        <span className="text-xs font-mono font-medium text-stone-700">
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
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none text-xs border ${timing.surface}`}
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
            className="text-xs border-stone-800 text-stone-900 hover:bg-stone-900 hover:text-white font-semibold transition-all"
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
          <div
            className={`p-4 rounded-none border transition-all ${
              selectedFilter === 'overdue'
                ? 'ring-2 ring-stone-900 border-stone-900 bg-white shadow-xs'
                : 'border-stone-200 bg-rose-50/50 hover:border-stone-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-rose-800">
                {t.dueOrders.overdue}
              </span>
              <CircleAlert className="w-4 h-4 text-rose-600" />
            </div>
            <h3 className="text-2xl font-black text-rose-700 mt-2 font-mono">
              {toNepaliDigits(counts.overdue)}
            </h3>
            <p className="text-[11px] text-rose-600 mt-0.5 font-medium">समय नाघेका अर्डरहरू</p>
          </div>
        </button>

        {/* Due Today Card */}
        <button
          type="button"
          onClick={() => setSelectedFilter(selectedFilter === 'today' ? 'all' : 'today')}
          className="text-left"
        >
          <div
            className={`p-4 rounded-none border transition-all ${
              selectedFilter === 'today'
                ? 'ring-2 ring-stone-900 border-stone-900 bg-white shadow-xs'
                : 'border-stone-200 bg-amber-50/50 hover:border-stone-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-800">
                {t.dueOrders.today}
              </span>
              <CalendarClock className="w-4 h-4 text-amber-600" />
            </div>
            <h3 className="text-2xl font-black text-amber-800 mt-2 font-mono">
              {toNepaliDigits(counts.today)}
            </h3>
            <p className="text-[11px] text-amber-700 mt-0.5 font-medium">आजै बुझाउनुपर्ने</p>
          </div>
        </button>

        {/* Soon (2 days) Card */}
        <button
          type="button"
          onClick={() => setSelectedFilter(selectedFilter === 'soon' ? 'all' : 'soon')}
          className="text-left"
        >
          <div
            className={`p-4 rounded-none border transition-all ${
              selectedFilter === 'soon'
                ? 'ring-2 ring-stone-900 border-stone-900 bg-white shadow-xs'
                : 'border-stone-200 bg-stone-50/80 hover:border-stone-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-800">
                {t.dueOrders.next2Days}
              </span>
              <CalendarDays className="w-4 h-4 text-stone-600" />
            </div>
            <h3 className="text-2xl font-black text-stone-900 mt-2 font-mono">
              {toNepaliDigits(counts.soon)}
            </h3>
            <p className="text-[11px] text-stone-500 mt-0.5 font-medium">नजिकिएका अर्डरहरू</p>
          </div>
        </button>

        {/* Scheduled Card */}
        <button
          type="button"
          onClick={() => setSelectedFilter(selectedFilter === 'scheduled' ? 'all' : 'scheduled')}
          className="text-left"
        >
          <div
            className={`p-4 rounded-none border transition-all ${
              selectedFilter === 'scheduled'
                ? 'ring-2 ring-stone-900 border-stone-900 bg-white shadow-xs'
                : 'border-stone-200 bg-stone-50/50 hover:border-stone-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-700">
                {t.dueOrders.scheduled}
              </span>
              <ListFilter className="w-4 h-4 text-stone-500" />
            </div>
            <h3 className="text-2xl font-black text-stone-900 mt-2 font-mono">
              {toNepaliDigits(counts.scheduled)}
            </h3>
            <p className="text-[11px] text-stone-500 mt-0.5 font-medium">समयमै तालिकाबद्ध</p>
          </div>
        </button>
      </div>

      {/* Main Table Card */}
      <Card className="p-4 sm:p-5 border border-stone-200 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="अर्डर नं., काम वा ग्राहकबाट खोज्नुहोस्..."
              className="w-full text-xs sm:text-sm pl-10 pr-4 py-2 rounded-none bg-stone-50 border border-stone-200 text-stone-900 font-medium placeholder:text-stone-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-stone-900/10 focus:border-stone-900 shadow-xs transition-all"
            />
          </div>

          <div className="flex items-center gap-2">
            {selectedFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedFilter('all')}
                className="text-xs font-semibold text-stone-700 hover:text-stone-950 underline"
              >
                फिल्टर हटाउनुहोस्
              </button>
            )}
            <p className="text-xs text-stone-500">
              देखाउँदै: <strong className="font-mono font-bold text-stone-900">{toNepaliDigits(filteredOrders.length)}</strong> वटा अर्डर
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
