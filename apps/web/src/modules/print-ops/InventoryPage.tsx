import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PlusCircle, Package, AlertTriangle, CheckCircle, Search } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { Table, Column } from '../../components/Table';
import { Modal } from '../../components/Modal';
import { Input } from '../../components/Input';
import { t, toNepaliDigits, formatNepaliCurrency } from '../../locales/i18n';
import { api, PaperStock } from '../../services/api';

export const InventoryPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form State
  const [form, setForm] = useState({
    paperName: '',
    gsm: 130,
    sheetSize: '२३ x ३६ इन्च',
    reamsAvailable: 50,
    minThreshold: 10,
    ratePerReam: 2800,
  });

  const { data: stocks = [], isLoading } = useQuery({
    queryKey: ['stocks'],
    queryFn: api.getPaperStocks,
  });

  const createStockMutation = useMutation({
    mutationFn: api.createPaperStock,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stocks'] });
      setIsModalOpen(false);
      setForm({
        paperName: '',
        gsm: 130,
        sheetSize: '२३ x ३६ इन्च',
        reamsAvailable: 50,
        minThreshold: 10,
        ratePerReam: 2800,
      });
    },
  });

  const filteredStocks = stocks.filter((s) =>
    s.paperName.toLowerCase().includes(search.toLowerCase())
  );

  const lowStockCount = stocks.filter((s) => s.reamsAvailable <= s.minThreshold).length;
  const inStockCount = stocks.length - lowStockCount;

  const columns: Column<PaperStock>[] = [
    {
      header: t.inventory.paperName,
      accessor: (row) => (
        <div>
          <p className="font-bold text-slate-800">{row.paperName}</p>
          <span className="text-xs text-slate-400">साइज: {row.sheetSize}</span>
        </div>
      ),
    },
    {
      header: t.inventory.gsm,
      accessor: (row) => (
        <span className="font-mono font-semibold">{toNepaliDigits(row.gsm)} GSM</span>
      ),
    },
    {
      header: t.inventory.reams,
      accessor: (row) => {
        const isLow = row.reamsAvailable <= row.minThreshold;
        return (
          <span
            className={`font-mono font-bold ${
              isLow ? 'text-rose-600' : 'text-slate-900'
            }`}
          >
            {toNepaliDigits(row.reamsAvailable)} रिम
          </span>
        );
      },
    },
    {
      header: t.inventory.threshold,
      accessor: (row) => (
        <span className="text-slate-500">{toNepaliDigits(row.minThreshold)} रिम</span>
      ),
    },
    {
      header: t.inventory.ratePerReam,
      accessor: (row) => (
        <span className="font-semibold text-slate-800">
          {formatNepaliCurrency(row.ratePerReam)}
        </span>
      ),
    },
    {
      header: t.inventory.stockStatus,
      accessor: (row) => {
        const isLow = row.reamsAvailable <= row.minThreshold;
        return isLow ? (
          <Badge variant="rose" className="gap-1">
            <AlertTriangle size={12} />
            <span>{t.inventory.lowStock}</span>
          </Badge>
        ) : (
          <Badge variant="emerald" className="gap-1">
            <CheckCircle size={12} />
            <span>{t.inventory.inStock}</span>
          </Badge>
        );
      },
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createStockMutation.mutate({
      ...form,
      status: form.reamsAvailable <= form.minThreshold ? 'न्यून' : 'पर्याप्त',
    });
  };

  return (
    <div>
      <PageHeader
        title={t.inventory.title}
        subtitle="छापाखानामा प्रयोग हुने कागज, मसी तथा कच्चा सामग्रीहरूको मौज्दात नियन्त्रण"
        action={
          <Button
            variant="primary"
            icon={<PlusCircle size={18} />}
            onClick={() => setIsModalOpen(true)}
          >
            {t.inventory.addNewStock}
          </Button>
        }
      />

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-6">
        <Card className="border-l-4 border-l-teal-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase">कुल कागज प्रकार</p>
              <h4 className="text-3xl font-extrabold text-slate-900 mt-1 font-mono">
                {toNepaliDigits(stocks.length)}
              </h4>
            </div>
            <Package size={28} className="text-teal-600" />
          </div>
        </Card>

        <Card className="border-l-4 border-l-emerald-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase">पर्याप्त मौज्दात</p>
              <h4 className="text-3xl font-extrabold text-slate-900 mt-1 font-mono">
                {toNepaliDigits(inStockCount)}
              </h4>
            </div>
            <CheckCircle size={28} className="text-emerald-600" />
          </div>
        </Card>

        <Card className="border-l-4 border-l-rose-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase">तत्काल मगाउनुपर्ने</p>
              <h4 className="text-3xl font-extrabold text-rose-600 mt-1 font-mono">
                {toNepaliDigits(lowStockCount)}
              </h4>
            </div>
            <AlertTriangle size={28} className="text-rose-600" />
          </div>
        </Card>
      </div>

      {/* Search Input Bar */}
      <Card className="mb-6">
        <div className="relative">
          <Search
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="कागजको नाम वा ब्रान्ड खोजी गर्नुहोस्..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm bg-slate-50/70 border border-slate-200/90 rounded-xl text-slate-900 font-semibold placeholder:text-slate-400 placeholder:font-normal hover:bg-slate-50 hover:border-slate-300 focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600 shadow-xs transition-all"
          />
        </div>
      </Card>

      {/* Stock Table */}
      <Table
        columns={columns}
        data={filteredStocks}
        keyExtractor={(r) => r.id}
        loading={isLoading}
      />

      {/* Add Stock Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t.inventory.addNewStock}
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
              disabled={createStockMutation.isPending || !form.paperName}
            >
              {createStockMutation.isPending ? t.common.loading : t.common.save}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label={t.inventory.paperName}
            placeholder="उदा. सेन्चुरी आर्ट पेपर, बल्लारपुर बण्ड..."
            value={form.paperName}
            onChange={(e) => setForm({ ...form, paperName: e.target.value })}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              type="number"
              label={t.inventory.gsm}
              value={form.gsm}
              onChange={(e) => setForm({ ...form, gsm: Number(e.target.value) })}
              required
            />
            <Input
              label={t.inventory.size}
              value={form.sheetSize}
              onChange={(e) => setForm({ ...form, sheetSize: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              type="number"
              label={t.inventory.reams}
              value={form.reamsAvailable}
              onChange={(e) =>
                setForm({ ...form, reamsAvailable: Number(e.target.value) })
              }
              required
            />
            <Input
              type="number"
              label={t.inventory.threshold}
              value={form.minThreshold}
              onChange={(e) =>
                setForm({ ...form, minThreshold: Number(e.target.value) })
              }
              required
            />
            <Input
              type="number"
              label={t.inventory.ratePerReam}
              value={form.ratePerReam}
              onChange={(e) =>
                setForm({ ...form, ratePerReam: Number(e.target.value) })
              }
              required
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
