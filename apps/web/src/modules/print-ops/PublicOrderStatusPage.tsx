import React from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, Check, CircleDot, Clock, FileText, Package, Printer } from 'lucide-react';
import { api } from '../../services/api';
import { toNepaliDigits } from '../../locales/i18n';

const fallbackStages = ['नयाँ', 'डिजाइन', 'प्लेट', 'छपाई', 'फिनिसिङ', 'सम्पन्न'];

function formatDate(value?: string) {
  if (!value) return 'तोकिएको छैन';
  return toNepaliDigits(value.slice(0, 10));
}

export function PublicOrderStatusPage() {
  const { orderNumber = '' } = useParams<{ orderNumber: string }>();
  const { data: order, isLoading, error } = useQuery({
    queryKey: ['public-order-status', orderNumber],
    queryFn: () => api.getPublicOrderStatus(orderNumber),
    enabled: Boolean(orderNumber),
    retry: 1,
  });
  const stages = order?.workflowStages?.length
    ? order.workflowStages
    : fallbackStages.map((name) => ({ code: name, name }));
  const currentIndex = order
    ? order.status === 'completed'
      ? Math.max(0, stages.length - 1)
      : Math.max(0, stages.findIndex((stage) => stage.code === order.currentDepartmentCode || stage.name === order.stage))
    : 0;

  return (
    <main className="min-h-screen bg-stone-100 px-4 py-8 text-stone-900">
      <div className="mx-auto max-w-3xl space-y-5">
        <header className="border-b-4 border-teal-600 bg-stone-900 px-5 py-4 text-white shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center bg-teal-600 font-black"><Printer size={19} /></span>
            <div><h1 className="font-bold">प्रिन्टफ्लो</h1><p className="text-xs text-stone-300">सार्वजनिक अर्डर स्थिति</p></div>
          </div>
        </header>

        {isLoading && <section className="bg-white p-10 text-center text-sm"><Clock className="mx-auto mb-3 animate-spin text-teal-700" />स्थिति लोड हुँदैछ...</section>}
        {error && <section className="border border-rose-200 bg-white p-10 text-center"><h2 className="font-bold">अर्डर फेला परेन</h2><p className="mt-2 text-sm text-stone-600">यो सार्वजनिक स्थिति लिङ्क मान्य छैन वा अर्डर उपलब्ध छैन।</p></section>}

        {order && <>
          <section className="border border-stone-300 bg-white shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 bg-stone-50 px-5 py-4">
              <div><p className="text-[11px] font-bold uppercase tracking-wide text-stone-500">अर्डर नं.</p><h2 className="font-mono text-xl font-black">{order.orderNumber}</h2><p className="mt-1 text-sm font-semibold">{order.jobTitle}</p></div>
              <span className="border border-teal-200 bg-teal-50 px-3 py-1 text-sm font-bold text-teal-800">हाल: {order.stage}</span>
            </div>
            <div className="grid gap-4 p-5 sm:grid-cols-3 text-sm">
              <div className="flex gap-2"><Package className="mt-0.5 h-4 w-4 text-stone-500" /><div><p className="text-xs text-stone-500">कामको विवरण</p><p className="font-semibold">{toNepaliDigits(order.quantity)} · {order.paperType}</p></div></div>
              <div className="flex gap-2"><Calendar className="mt-0.5 h-4 w-4 text-stone-500" /><div><p className="text-xs text-stone-500">डेलिभरी मिति</p><p className="font-semibold">{formatDate(order.deliveryDate)}</p></div></div>
              <div className="flex gap-2"><FileText className="mt-0.5 h-4 w-4 text-stone-500" /><div><p className="text-xs text-stone-500">अर्डर दर्ता</p><p className="font-semibold">{formatDate(order.createdAt)}</p></div></div>
            </div>
          </section>

          <section className="border border-stone-300 bg-white p-5 shadow-sm">
            <h3 className="font-bold">उत्पादन प्रगति</h3>
            <div className="mt-5 space-y-3">
              {stages.map((stage, index) => {
                const done = index < currentIndex || order.stage === 'सम्पन्न';
                const current = index === currentIndex && order.stage !== 'सम्पन्न';
                return <div key={stage.code} className={`flex items-center gap-3 border p-3 ${current ? 'border-teal-400 bg-teal-50' : done ? 'border-stone-200 bg-white' : 'border-stone-200 bg-stone-50 text-stone-400'}`}>
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full ${done ? 'bg-teal-600 text-white' : current ? 'border-2 border-teal-600 text-teal-700' : 'border border-stone-300'}`}>{done ? <Check size={15} /> : <CircleDot size={14} />}</span>
                  <span className="text-sm font-semibold">{stage.name}</span>{current && <span className="ml-auto text-xs font-bold text-teal-700">हालको चरण</span>}
                </div>;
              })}
            </div>
          </section>
        </>}
      </div>
    </main>
  );
}
