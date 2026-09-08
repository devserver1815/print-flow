import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PlusCircle, Search, Filter, CheckCircle, ArrowRight } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { Table, Column } from '../../components/Table';
import { TableToolbar } from '../../components/TableToolbar';
import { Modal } from '../../components/Modal';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { t, toNepaliDigits, formatNepaliCurrency } from '../../locales/i18n';
import { api, JobOrder } from '../../services/api';

export const OrdersPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedStage, setSelectedStage] = useState('सबै');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form state
  const [form, setForm] = useState({
    jobTitle: '',
    customerName: '',
    phone: '',
    paperType: '१०० जीएसएम आर्ट पेपर',
    quantity: 1000,
    unitPrice: 3.5,
    deliveryDate: new Date().toISOString().split('T')[0],
  });

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: api.getOrders,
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

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) =>
      api.updateOrderStatus(id, stage),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });

  const stagesList = ['सबै', 'नयाँ', 'डिजाइन', 'प्लेट', 'छपाई', 'फिनिसिङ', 'सम्पन्न'];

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

  const filteredOrders = orders.filter((order) => {
    const matchesSearch =
      order.jobTitle.toLowerCase().includes(search.toLowerCase()) ||
      order.customerName.toLowerCase().includes(search.toLowerCase()) ||
      order.orderNumber.toLowerCase().includes(search.toLowerCase());
    const matchesStage =
      selectedStage === 'सबै' || order.stage === selectedStage;
    return matchesSearch && matchesStage;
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
        <button
          type="button"
          onClick={() => navigate(`/order-status/${encodeURIComponent(row.orderNumber)}`)}
          className="font-mono font-bold text-stone-950 hover:text-stone-700 hover:underline text-left cursor-pointer"
          title="अर्डर स्थिति तथा टाइमलाइन हेर्न क्लिक गर्नुहोस्"
        >
          {row.orderNumber}
        </button>
      ),
    },
    {
      header: t.orders.jobTitle,
      accessor: (row) => (
        <div>
          <p className="font-bold text-stone-900">{row.jobTitle}</p>
          <span className="text-xs text-stone-500">{row.paperType}</span>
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
        <span className="text-xs text-stone-600 font-medium">
          {toNepaliDigits(row.deliveryDate)}
        </span>
      ),
    },
    {
      header: t.common.action,
      accessor: (row) => {
        const next = getNextStage(row.stage);
        return (
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="text-xs text-stone-700 border-stone-300 hover:bg-stone-100"
              onClick={() => navigate(`/order-status/${encodeURIComponent(row.orderNumber)}`)}
              title="अर्डर स्थिति तथा टाइमलाइन ट्र्याक गर्नुहोस्"
            >
              स्थिति
            </Button>
            {next ? (
              <Button
                variant="outline"
                size="sm"
                className="text-xs border-stone-800 text-stone-900 hover:bg-stone-100 font-semibold"
                onClick={() =>
                  updateStatusMutation.mutate({ id: row.id, stage: next })
                }
                disabled={updateStatusMutation.isPending}
              >
                <span>{next} मा लैजानुहोस्</span>
                <ArrowRight size={13} className="ml-1" />
              </Button>
            ) : (
              <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                <CheckCircle size={14} /> सम्पन्न
              </span>
            )}
          </div>
        );
      },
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
        title={t.orders.title}
        subtitle="छापाखानाका सबै सक्रिय तथा सम्पन्न जब अर्डरहरूको व्यवस्थापन"
      />

      {/* Orders Table */}
      <Table
        columns={columns}
        data={filteredOrders}
        keyExtractor={(r) => r.id}
        loading={isLoading}
        toolbar={<TableToolbar search={search} setSearch={setSearch} placeholder="अर्डर नं., काम वा ग्राहक खोज्नुहोस्..." filters={stagesList.map(stage => <button key={stage} onClick={() => setSelectedStage(stage)} className={`px-2 py-1 ${selectedStage === stage ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100'}`}>{stage}</button>)} action={<Button size="sm" variant="primary" icon={<PlusCircle size={15} />} onClick={() => navigate('/orders/new')}>{t.orders.newOrder}</Button>} />}
      />

      {/* Create Order Modal */}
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
            placeholder="उदा. मासिक पत्रिका, ब्रोसर, लेटरप्याड..."
            value={form.jobTitle}
            onChange={(e) => setForm({ ...form, jobTitle: e.target.value })}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t.orders.customerName}
              placeholder="ग्राहक / फर्मको नाम"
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
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-none flex items-center justify-between text-sm">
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
