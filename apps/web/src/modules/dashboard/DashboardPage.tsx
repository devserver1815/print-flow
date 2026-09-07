import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Printer,
  TrendingUp,
  AlertTriangle,
  Users,
  PlusCircle,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { Table, Column } from '../../components/Table';
import { Modal } from '../../components/Modal';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { t, toNepaliDigits, formatNepaliCurrency } from '../../locales/i18n';
import { api, JobOrder } from '../../services/api';

export const DashboardPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form State
  const [form, setForm] = useState({
    jobTitle: '',
    customerName: '',
    phone: '',
    paperType: '१०० जीएसएम आर्ट पेपर',
    quantity: 1000,
    unitPrice: 3.5,
    deliveryDate: new Date().toISOString().split('T')[0],
  });

  const { data: orders = [], isLoading: loadingOrders } = useQuery({
    queryKey: ['orders'],
    queryFn: api.getOrders,
  });

  const { data: stocks = [] } = useQuery({
    queryKey: ['stocks'],
    queryFn: api.getPaperStocks,
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: api.getEmployees,
  });

  const createOrderMutation = useMutation({
    mutationFn: api.createOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      setIsModalOpen(false);
      setForm({
        jobTitle: '',
        customerName: '',
        phone: '',
        paperType: '१०० जीएसएम आर्ट पेपर',
        quantity: 1000,
        unitPrice: 3.5,
        deliveryDate: new Date().toISOString().split('T')[0],
      });
    },
  });

  const activeOrdersCount = orders.filter(
    (o) => o.stage !== 'सम्पन्न' && o.stage !== 'रद्द'
  ).length;

  const lowStockCount = stocks.filter((s) => s.reamsAvailable <= s.minThreshold).length;

  const totalRevenue = orders.reduce((sum, o) => sum + (o.totalPrice || 0), 0);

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
        <span className="font-mono font-bold text-teal-700">{row.orderNumber}</span>
      ),
    },
    {
      header: t.orders.jobTitle,
      accessor: (row) => (
        <div>
          <p className="font-bold text-slate-800">{row.jobTitle}</p>
          <p className="text-xs text-slate-400">{row.paperType}</p>
        </div>
      ),
    },
    {
      header: t.orders.customerName,
      accessor: (row) => (
        <div>
          <p className="font-medium text-slate-700">{row.customerName}</p>
          <p className="text-xs text-slate-400">{row.phone}</p>
        </div>
      ),
    },
    {
      header: t.orders.quantity,
      accessor: (row) => (
        <span className="font-semibold">{toNepaliDigits(row.quantity)} थान</span>
      ),
    },
    {
      header: t.orders.totalPrice,
      accessor: (row) => (
        <span className="font-bold text-slate-900">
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
        <span className="text-xs text-slate-500 font-medium">
          {toNepaliDigits(row.deliveryDate)}
        </span>
      ),
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createOrderMutation.mutate({
      ...form,
      totalPrice: form.quantity * form.unitPrice,
      stage: 'नयाँ',
    });
  };

  return (
    <div>
      <PageHeader
        title={t.dashboard.title}
        subtitle={t.app.tagline}
        action={
          <Button
            variant="primary"
            icon={<PlusCircle size={18} />}
            onClick={() => setIsModalOpen(true)}
          >
            {t.orders.newOrder}
          </Button>
        }
      />

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        <Card className="border-l-4 border-l-teal-600 bg-gradient-to-br from-white to-teal-50/20">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase text-slate-500 tracking-wider">
                {t.dashboard.activeOrders}
              </p>
              <h4 className="text-3xl font-extrabold text-slate-900 mt-2 font-mono">
                {toNepaliDigits(activeOrdersCount)}
              </h4>
              <p className="text-xs text-teal-600 font-medium mt-1">
                हाल प्रेसमा चालु रहेका
              </p>
            </div>
            <div className="p-3 bg-teal-100/70 text-teal-800 rounded-xl">
              <Printer size={26} />
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-emerald-600 bg-gradient-to-br from-white to-emerald-50/20">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase text-slate-500 tracking-wider">
                {t.dashboard.todayRevenue}
              </p>
              <h4 className="text-2xl font-extrabold text-slate-900 mt-2">
                {formatNepaliCurrency(totalRevenue)}
              </h4>
              <p className="text-xs text-emerald-600 font-medium mt-1">
                कुल कारोबार मूल्य
              </p>
            </div>
            <div className="p-3 bg-emerald-100/70 text-emerald-800 rounded-xl">
              <TrendingUp size={26} />
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-amber-500 bg-gradient-to-br from-white to-amber-50/20">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase text-slate-500 tracking-wider">
                {t.dashboard.lowStockAlerts}
              </p>
              <h4 className="text-3xl font-extrabold text-slate-900 mt-2 font-mono">
                {toNepaliDigits(lowStockCount)}
              </h4>
              <p className="text-xs text-amber-600 font-medium mt-1">
                कागज स्टक मगाउनुपर्ने
              </p>
            </div>
            <div className="p-3 bg-amber-100/70 text-amber-800 rounded-xl">
              <AlertTriangle size={26} />
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-sky-600 bg-gradient-to-br from-white to-sky-50/20">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase text-slate-500 tracking-wider">
                {t.dashboard.presentEmployees}
              </p>
              <h4 className="text-3xl font-extrabold text-slate-900 mt-2 font-mono">
                {toNepaliDigits(employees.length)} / {toNepaliDigits(employees.length)}
              </h4>
              <p className="text-xs text-sky-600 font-medium mt-1">
                सबै कर्मचारी कार्यक्षेत्रमा
              </p>
            </div>
            <div className="p-3 bg-sky-100/70 text-sky-800 rounded-xl">
              <Users size={26} />
            </div>
          </div>
        </Card>
      </div>

      {/* Workflow Stage Progress Summary */}
      <Card
        title={t.dashboard.workflowOverview}
        subtitle="छापाखाना कार्यप्रवाह चरणहरूको प्रत्यक्ष अवस्था"
        className="mb-8"
      >
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: t.orders.stages.new, key: 'नयाँ', color: 'bg-blue-500' },
            { label: t.orders.stages.design, key: 'डिजाइन', color: 'bg-purple-500' },
            { label: t.orders.stages.plate, key: 'प्लेट', color: 'bg-amber-500' },
            { label: t.orders.stages.printing, key: 'छपाई', color: 'bg-teal-500' },
            { label: t.orders.stages.finishing, key: 'फिनिसिङ', color: 'bg-indigo-500' },
          ].map((st) => {
            const count = orders.filter((o) => o.stage === st.key).length;
            return (
              <div
                key={st.key}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-600">{st.label}</span>
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${st.color}`}
                  />
                </div>
                <div className="mt-3">
                  <span className="text-2xl font-black text-slate-800 font-mono">
                    {toNepaliDigits(count)}
                  </span>
                  <span className="text-xs text-slate-400 ml-1">अर्डर</span>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Recent Orders Section */}
      <Card
        title={t.dashboard.recentOrders}
        subtitle="हालै दर्ता भएका छापाखाना अर्डरहरूको संक्षिप्त तालिका"
        action={
          <Link
            to="/orders"
            className="text-xs font-bold text-teal-700 hover:text-teal-800 flex items-center gap-1.5 hover:underline"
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

      {/* New Order Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t.orders.newOrder}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setIsModalOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              variant="primary"
              onClick={handleSubmit}
              disabled={createOrderMutation.isPending || !form.jobTitle || !form.customerName}
            >
              {createOrderMutation.isPending ? t.common.loading : t.common.save}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label={t.orders.jobTitle}
            placeholder="उदा. मासिक पत्रिका, विवाह कार्ड, पुस्तक छपाई..."
            value={form.jobTitle}
            onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t.orders.customerName}
              placeholder="ग्राहक / संस्थाको नाम"
              value={form.customerName}
              onChange={(e) => setForm({ ...form, customerName: e.target.value })}
              required
            />
            <Input
              label={t.common.phone}
              placeholder="९८xxxxxxxx"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <Select
            label={t.orders.paperType}
            value={form.paperType}
            onChange={(e) => setForm({ ...form, paperType: e.target.value })}
            options={[
              { value: '१०० जीएसएम आर्ट पेपर', label: '१०० जीएसएम आर्ट पेपर' },
              { value: '१३० जीएसएम ग्लस पेपर', label: '१३० जीएसएम ग्लस पेपर' },
              { value: '७० जीएसएम मेपलिथोस (पुस्तक)', label: '७० जीएसएम मेपलिथोस (पुस्तक)' },
              { value: '३०० जीएसएम कार्ड बोर्ड', label: '३०० जीएसएम कार्ड बोर्ड' },
              { value: '८० जीएसएम बण्ड पेपर', label: '८० जीएसएम बण्ड पेपर' },
            ]}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              type="number"
              label={t.orders.quantity}
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
              required
            />
            <Input
              type="number"
              step="0.1"
              label={t.orders.unitPrice}
              value={form.unitPrice}
              onChange={(e) => setForm({ ...form, unitPrice: Number(e.target.value) })}
              required
            />
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-sm">
            <span className="text-slate-600 font-medium">{t.orders.totalPrice}:</span>
            <span className="font-extrabold text-teal-700 text-base">
              {formatNepaliCurrency(form.quantity * form.unitPrice)}
            </span>
          </div>
          <Input
            type="date"
            label={t.orders.deliveryDate}
            value={form.deliveryDate}
            onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })}
            required
          />
        </form>
      </Modal>
    </div>
  );
};
