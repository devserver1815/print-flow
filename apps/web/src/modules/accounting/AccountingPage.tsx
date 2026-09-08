import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  PlusCircle,
  FileSpreadsheet,
  Receipt,
  BookOpen,
  DollarSign,
  CheckCircle,
  Clock,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { Table, Column } from '../../components/Table';
import { Modal } from '../../components/Modal';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { t, toNepaliDigits, formatNepaliCurrency } from '../../locales/i18n';
import { api, Invoice, AccountItem } from '../../services/api';

export const AccountingPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'invoices' | 'accounts'>('invoices');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Form State
  const [form, setForm] = useState({
    customerName: '',
    subtotal: 10000,
    paymentStatus: 'बाँकी' as 'भुक्तानी_भयो' | 'आंशिक' | 'बाँकी',
  });

  const { data: invoices = [], isLoading: loadingInvoices } = useQuery({
    queryKey: ['invoices'],
    queryFn: api.getInvoices,
  });

  const { data: accounts = [], isLoading: loadingAccounts } = useQuery({
    queryKey: ['accounts'],
    queryFn: api.getAccounts,
  });

  const createInvoiceMutation = useMutation({
    mutationFn: api.createInvoice,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      setIsModalOpen(false);
      setForm({
        customerName: '',
        subtotal: 10000,
        paymentStatus: 'बाँकी',
      });
    },
  });

  // 13% Nepal VAT computation
  const vatAmount = form.subtotal * 0.13;
  const grandTotal = form.subtotal + vatAmount;

  const totalInvoiced = invoices.reduce((acc, i) => acc + (i.grandTotal || 0), 0);
  const totalVat = invoices.reduce((acc, i) => acc + (i.vatAmount || 0), 0);

  const invoiceColumns: Column<Invoice>[] = [
    {
      header: t.accounting.invoiceNo,
      accessor: (row) => (
        <span className="font-mono font-bold text-stone-950">{row.invoiceNumber}</span>
      ),
    },
    {
      header: t.orders.customerName,
      accessor: (row) => <span className="font-semibold text-slate-800">{row.customerName}</span>,
    },
    {
      header: t.accounting.subtotal,
      accessor: (row) => (
        <span className="text-slate-600">{formatNepaliCurrency(row.subtotal)}</span>
      ),
    },
    {
      header: t.accounting.vat,
      accessor: (row) => (
        <span className="font-medium text-amber-700">
          {formatNepaliCurrency(row.vatAmount)}
        </span>
      ),
    },
    {
      header: t.accounting.grandTotal,
      accessor: (row) => (
        <span className="font-extrabold text-slate-900">
          {formatNepaliCurrency(row.grandTotal)}
        </span>
      ),
    },
    {
      header: t.accounting.paymentStatus,
      accessor: (row) => {
        const variant =
          row.paymentStatus === 'भुक्तानी_भयो'
            ? 'emerald'
            : row.paymentStatus === 'आंशिक'
            ? 'amber'
            : 'rose';
        return <Badge variant={variant}>{row.paymentStatus}</Badge>;
      },
    },
  ];

  const accountColumns: Column<AccountItem>[] = [
    {
      header: 'खाता नम्बर',
      accessor: (row) => (
        <span className="font-mono font-bold text-slate-700">{row.accountNumber}</span>
      ),
    },
    {
      header: 'खाताको नाम',
      accessor: (row) => (
        <span className="font-semibold text-slate-900">{row.nameNepali}</span>
      ),
    },
    {
      header: 'प्रकार (वर्ग)',
      accessor: (row) => {
        const variant =
          row.type === 'सम्पत्ति'
            ? 'teal'
            : row.type === 'दायित्व'
            ? 'amber'
            : row.type === 'आम्दानी'
            ? 'emerald'
            : 'rose';
        return <Badge variant={variant}>{row.type}</Badge>;
      },
    },
    {
      header: 'हालको ब्यालेन्स',
      accessor: (row) => (
        <span className="font-mono font-bold text-slate-900">
          {formatNepaliCurrency(row.balance)}
        </span>
      ),
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createInvoiceMutation.mutate({
      customerName: form.customerName,
      subtotal: form.subtotal,
      vatAmount,
      grandTotal,
      paymentStatus: form.paymentStatus,
    });
  };

  return (
    <div>
      <PageHeader
        title={t.accounting.title}
        subtitle="दोहोरो लेखा प्रणाली, मूल्य अभिवृद्धि कर (भ्याट १३%), बीजक तथा वित्तीय खाताहरू"
        action={
          <Button
            variant="primary"
            icon={<PlusCircle size={18} />}
            onClick={() => setIsModalOpen(true)}
          >
            {t.accounting.newInvoice}
          </Button>
        }
      />

      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white p-5 rounded-none border border-stone-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">कुल बिलिङ रकम</p>
            <h4 className="text-2xl font-black text-stone-950 mt-1 font-mono">
              {formatNepaliCurrency(totalInvoiced)}
            </h4>
            <p className="text-xs text-stone-500 font-medium mt-1">जारी गरिएका सबै बिल</p>
          </div>
          <div className="w-11 h-11 rounded-none bg-stone-100 text-stone-800 flex items-center justify-center border border-stone-200">
            <Receipt size={22} />
          </div>
        </div>

        <div className="bg-white p-5 rounded-none border border-stone-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">
              {t.accounting.vat}
            </p>
            <h4 className="text-2xl font-black text-stone-950 mt-1 font-mono">
              {formatNepaliCurrency(totalVat)}
            </h4>
            <p className="text-xs text-stone-500 font-medium mt-1">सरकारलाई बुझाउनुपर्ने कर</p>
          </div>
          <div className="w-11 h-11 rounded-none bg-stone-100 text-stone-800 flex items-center justify-center border border-stone-200">
            <DollarSign size={22} />
          </div>
        </div>

        <div className="bg-white p-5 rounded-none border border-stone-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">सक्रिय खाताहरू</p>
            <h4 className="text-3xl font-black text-stone-950 mt-1 font-mono">
              {toNepaliDigits(accounts.length)}
            </h4>
            <p className="text-xs text-stone-500 font-medium mt-1">वर्गीकृत लेजर खाता</p>
          </div>
          <div className="w-11 h-11 rounded-none bg-stone-100 text-stone-800 flex items-center justify-center border border-stone-200">
            <BookOpen size={22} />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-stone-200 mb-6">
        <button
          onClick={() => setActiveTab('invoices')}
          className={`pb-2.5 px-3 text-sm font-bold border-b-2 transition-all ${
            activeTab === 'invoices'
              ? 'border-stone-900 text-stone-950'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          {t.accounting.invoices}
        </button>
        <button
          onClick={() => setActiveTab('accounts')}
          className={`pb-2.5 px-3 text-sm font-bold border-b-2 transition-all ${
            activeTab === 'accounts'
              ? 'border-stone-900 text-stone-950'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          {t.accounting.chartOfAccounts}
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'invoices' ? (
        <Table
          columns={invoiceColumns}
          data={invoices}
          keyExtractor={(r) => r.id}
          loading={loadingInvoices}
        />
      ) : (
        <Table
          columns={accountColumns}
          data={accounts}
          keyExtractor={(r) => r.id}
          loading={loadingAccounts}
        />
      )}

      {/* New Invoice Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t.accounting.newInvoice}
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
              disabled={createInvoiceMutation.isPending || !form.customerName}
            >
              {createInvoiceMutation.isPending ? t.common.loading : t.common.save}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label={t.orders.customerName}
            placeholder="ग्राहक वा कम्पनीको नाम"
            value={form.customerName}
            onChange={(e) => setForm({ ...form, customerName: e.target.value })}
            required
          />
          <Input
            type="number"
            label={t.accounting.subtotal}
            value={form.subtotal}
            onChange={(e) => setForm({ ...form, subtotal: Number(e.target.value) })}
            required
          />

          {/* Automatic 13% VAT Calculation Breakdown */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-none space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>{t.accounting.subtotal}:</span>
              <span className="font-mono">{formatNepaliCurrency(form.subtotal)}</span>
            </div>
            <div className="flex justify-between text-amber-700 font-medium">
              <span>{t.accounting.vat}:</span>
              <span className="font-mono">+{formatNepaliCurrency(vatAmount)}</span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between font-extrabold text-slate-900 text-base">
              <span>{t.accounting.grandTotal}:</span>
              <span className="text-teal-700 font-mono">
                {formatNepaliCurrency(grandTotal)}
              </span>
            </div>
          </div>

          <Select
            label={t.accounting.paymentStatus}
            value={form.paymentStatus}
            onChange={(e) =>
              setForm({
                ...form,
                paymentStatus: e.target.value as 'भुक्तानी_भयो' | 'आंशिक' | 'बाँकी',
              })
            }
            options={[
              { value: 'बाँकी', label: t.accounting.pending },
              { value: 'आंशिक', label: t.accounting.partial },
              { value: 'भुक्तानी_भयो', label: t.accounting.paid },
            ]}
          />
        </form>
      </Modal>
    </div>
  );
};
