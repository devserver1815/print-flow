import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { FilePlus2, Loader2 } from 'lucide-react';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { PageHeader } from '../../components/PageHeader';
import { api, Invoice } from '../../services/api';

const money = (amount: number) => new Intl.NumberFormat('ne-NP', {
  style: 'currency', currency: 'NPR', maximumFractionDigits: 2,
}).format(Number(amount) || 0);

export const AccountingPage: React.FC = () => {
  const [customerName, setCustomerName] = useState('');
  const [jobOrderId, setJobOrderId] = useState('');
  const [subtotal, setSubtotal] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<Invoice['paymentStatus']>('बाँकी');
  const [error, setError] = useState('');
  const createInvoice = useMutation({
    mutationFn: api.createInvoice,
    onSuccess: () => {
      setCustomerName('');
      setJobOrderId('');
      setSubtotal('');
      setPaymentStatus('बाँकी');
      setError('');
    },
    onError: (reason: Error) => setError(reason.message || 'बिल जारी गर्न सकिएन।'),
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const amount = Number(subtotal);
    if (!customerName.trim() || !Number.isFinite(amount) || amount < 0) {
      setError('ग्राहकको नाम र मान्य रकम भर्नुहोस्।');
      return;
    }
    setError('');
    createInvoice.mutate({ customerName: customerName.trim(), jobOrderId: jobOrderId.trim() || undefined, subtotal: amount, paymentStatus });
  };

  return (
    <div className="space-y-5">
      <PageHeader title="बिल तथा लेखा" subtitle="नयाँ बिल थप्नुहोस् र जारी गरिएका बिलहरू हेर्नुहोस्" />

      <Card title="नयाँ बिल थप्नुहोस् (Add Bill)" subtitle="ग्राहक र बिल रकम प्रविष्ट गर्नुहोस्">
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-semibold text-stone-700">ग्राहकको नाम *
              <input required value={customerName} onChange={(event) => setCustomerName(event.target.value)} className="mt-1.5 h-9 w-full border border-stone-300 bg-white px-3 text-sm font-normal focus:border-teal-700 focus:outline-none" />
            </label>
            <label className="text-xs font-semibold text-stone-700">अर्डर ID (ऐच्छिक)
              <input value={jobOrderId} onChange={(event) => setJobOrderId(event.target.value)} className="mt-1.5 h-9 w-full border border-stone-300 bg-white px-3 text-sm font-normal focus:border-teal-700 focus:outline-none" />
            </label>
            <label className="text-xs font-semibold text-stone-700">बिल रकम (रु.) *
              <input required type="number" min="0" step="0.01" value={subtotal} onChange={(event) => setSubtotal(event.target.value)} className="mt-1.5 h-9 w-full border border-stone-300 bg-white px-3 text-sm font-normal focus:border-teal-700 focus:outline-none" />
            </label>
            <label className="text-xs font-semibold text-stone-700">भुक्तानी स्थिति
              <select value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value as Invoice['paymentStatus'])} className="mt-1.5 h-9 w-full border border-stone-300 bg-white px-3 text-sm font-normal focus:border-teal-700 focus:outline-none">
                <option value="बाँकी">बाँकी</option>
                <option value="आंशिक">आंशिक</option>
                <option value="भुक्तानी_भयो">भुक्तानी भयो</option>
              </select>
            </label>
          </div>
          {error && <p role="alert" className="text-xs font-medium text-rose-700">{error}</p>}
          {createInvoice.data && <div role="status" className="border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            बिल {createInvoice.data.invoiceNumber} जारी भयो। जम्मा रकम: {money(createInvoice.data.grandTotal)}
          </div>}
          <div className="flex justify-end border-t border-stone-100 pt-3">
            <Button type="submit" size="sm" disabled={createInvoice.isPending} icon={createInvoice.isPending ? <Loader2 size={14} className="animate-spin" /> : <FilePlus2 size={14} />}>
              {createInvoice.isPending ? 'जारी गर्दैछ...' : 'बिल थप्नुहोस्'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
