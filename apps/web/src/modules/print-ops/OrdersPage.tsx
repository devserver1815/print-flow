import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PlusCircle, Search, Filter, Eye, Pencil, Activity } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { Table, Column } from '../../components/Table';
import { TableToolbar } from '../../components/TableToolbar';
import { Modal } from '../../components/Modal';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { t, toNepaliDigits } from '../../locales/i18n';
import { api, JobOrder } from '../../services/api';
import { NepaliDatePickerInput } from '../../components/NepaliDatePickerInput';
import { inputDate } from './order-templates/defaults';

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
    deliveryDate: inputDate(0),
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
        deliveryDate: inputDate(0),
      });
    },
  });

  const stagesList = ['सबै', 'नयाँ', 'डिजाइन', 'प्लेट', 'छपाई', 'फिनिसिङ', 'सम्पन्न'];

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
        <span
          className="font-mono font-bold text-stone-950 hover:underline"
          title="अर्डर विवरण हेर्नुहोस्"
        >
          {row.orderNumber}
        </span>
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
      accessor: (row) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="outline"
            size="sm"
            icon={<Eye size={13} className="text-stone-500" />}
            className="text-xs text-stone-700 border-stone-300 hover:bg-stone-100 font-semibold px-2 py-1"
            onClick={() => navigate(`/orders/${row.id}`)}
            title="अर्डरको सम्पूर्ण विवरण हेर्नुहोस्"
          >
            विवरण
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={<Pencil size={13} className="text-stone-500" />}
            className={`text-xs text-stone-700 border-stone-300 font-semibold px-2 py-1 ${
              row.status === 'completed' || row.stage === 'सम्पन्न'
                ? 'opacity-40 cursor-not-allowed'
                : 'hover:bg-stone-100'
            }`}
            disabled={row.status === 'completed' || row.stage === 'सम्पन्न'}
            onClick={() => {
              if (row.status !== 'completed' && row.stage !== 'सम्पन्न') {
                navigate(`/orders/${row.id}/edit`);
              }
            }}
            title={
              row.status === 'completed' || row.stage === 'सम्पन्न'
                ? 'सम्पन्न भएको अर्डर सम्पादन गर्न सकिँदैन'
                : 'अर्डर सम्पादन गर्नुहोस्'
            }
          >
            सम्पादन
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={<Activity size={13} className="text-stone-500" />}
            className="text-xs text-stone-700 border-stone-300 hover:bg-stone-100 px-2 py-1"
            onClick={() => navigate(`/order-status/${encodeURIComponent(row.orderNumber)}`)}
            title="अर्डर स्थिति तथा टाइमलाइन ट्र्याक गर्नुहोस्"
          >
            स्थिति
          </Button>
        </div>
      ),
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createOrderMutation.mutate({
      ...form,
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
        onRowClick={(row) => navigate(`/orders/${row.id}`)}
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
          <div>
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
          </div>
          <NepaliDatePickerInput
            label={t.orders.deliveryDate}
            value={form.deliveryDate}
            onChange={(val) => setForm({ ...form, deliveryDate: val })}
            required
          />
        </form>
      </Modal>
    </div>
  );
};
