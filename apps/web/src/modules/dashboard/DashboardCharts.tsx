import { useState } from 'react';
import { Link } from 'react-router-dom';
import { JobOrder } from '../../services/api';
import { t, toNepaliDigits } from '../../locales/i18n';
import { getDueTiming } from '../../utils/dueTiming';
import { Card } from '../../components/Card';

const labels = t.rearrangement;
type Bucket = { key: string; label: string; orders: JobOrder[]; color: string };

export function DashboardCharts({ orders, loading }: { orders: JobOrder[]; loading: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  const active = orders.filter(order => order.stage !== 'सम्पन्न' && order.stage !== 'रद्द' && order.status !== 'completed');
  const completed = orders.filter(order => order.stage === 'सम्पन्न' || order.status === 'completed');
  const stages: Bucket[] = Array.from(new Set([...Object.values(t.orders.stages), ...active.map(order => order.stage)]))
    .filter(stage => stage !== 'सम्पन्न' && stage !== 'रद्द')
    .map((stage, index) => ({ key: `stage:${stage}`, label: stage, orders: active.filter(order => order.stage === stage), color: ['#0f766e', '#6366f1', '#b45309', '#0369a1', '#7c3aed'][index % 5] }));
  const delivery: Bucket[] = [
    { key: 'overdue', label: labels.overdue, color: '#be123c' },
    { key: 'today', label: labels.today, color: '#d97706' },
    { key: 'soon', label: labels.soon, color: '#a16207' },
    { key: 'scheduled', label: labels.scheduled, color: '#0f766e' },
    { key: 'unscheduled', label: labels.unscheduled, color: '#78716c' },
  ].map(bucket => ({ ...bucket, orders: active.filter(order => !order.deliveryDate || !Number.isFinite(new Date(order.deliveryDate).getTime()) ? bucket.key === 'unscheduled' : getDueTiming(order.deliveryDate).category === bucket.key) }));
  const metrics = [
    { key: 'active', label: labels.active, orders: active },
    delivery[0],
    { key: 'near', label: labels.soon, orders: [...delivery[1].orders, ...delivery[2].orders] },
    { key: 'completed', label: labels.completed, orders: completed },
  ];
  const selection = [...stages, ...delivery, ...metrics].find(bucket => bucket.key === selected);
  const choose = (key: string) => setSelected(current => current === key ? null : key);
  if (loading) return <p role="status">{t.common.loading}</p>;
  return <div className="space-y-5">
    <section className="rounded-none overflow-hidden bg-[#193335] text-[#f8f4ea]">
      <div className="p-6"><h2 className="text-3xl font-bold">{labels.pulse}</h2><p className="mt-2 text-sm text-emerald-50/75">{labels.pulseNote}</p></div>
      <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-white/10">{metrics.map(metric => <button key={metric.key} aria-pressed={selected === metric.key} onClick={() => choose(metric.key)} className={`text-left p-5 border-r border-white/10 hover:bg-white/10 ${selected === metric.key ? 'bg-white/10' : ''}`}><span className="text-xs text-emerald-50/75">{metric.label}</span><span className="block mt-2 text-3xl font-bold">{toNepaliDigits(metric.orders.length)}</span></button>)}</div>
    </section>
    <div className="grid gap-5 lg:grid-cols-2">{[{ title: labels.workload, buckets: stages }, { title: labels.delivery, buckets: delivery }].map(chart => {
      const max = Math.max(1, ...chart.buckets.map(bucket => bucket.orders.length));
      return <Card key={chart.title} title={chart.title} subtitle={labels.chartHint}><div className="space-y-2">{chart.buckets.map(bucket => <button key={bucket.key} aria-pressed={selected === bucket.key} onClick={() => choose(bucket.key)} title={`${bucket.label}: ${toNepaliDigits(bucket.orders.length)}`} className={`w-full rounded-none p-2 text-left hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700 ${selected === bucket.key ? 'bg-stone-100 ring-1 ring-stone-400' : ''}`}>
        <span className="flex justify-between mb-2 text-xs font-semibold"><span>{bucket.label}</span><span>{toNepaliDigits(bucket.orders.length)}</span></span>
        <span className="block h-3 rounded-full bg-stone-100 overflow-hidden"><span className="block h-full rounded-full transition-all duration-300" style={{ width: `${bucket.orders.length / max * 100}%`, backgroundColor: bucket.color }} /></span>
      </button>)}</div></Card>;
    })}</div>
    {selection && <Card title={`${selection.label} · ${toNepaliDigits(selection.orders.length)}`} action={<button className="text-sm underline" onClick={() => setSelected(null)}>{t.common.close}</button>}>
      <div aria-live="polite" className="max-h-80 overflow-y-auto">{selection.orders.length ? selection.orders.map(order => <Link key={order.id} to={`/order-status/${encodeURIComponent(order.orderNumber)}`} className="flex flex-wrap justify-between gap-2 p-3 border-b border-stone-100 hover:bg-stone-50"><span className="text-sm font-bold">{order.jobTitle}<span className="block text-xs font-normal text-stone-500">{order.customerName} · {toNepaliDigits(order.orderNumber)}</span></span><span className="text-xs">{order.stage} · {getDueTiming(order.deliveryDate).label}</span></Link>) : <p className="py-6 text-center text-sm text-stone-500">{labels.empty}</p>}</div>
    </Card>}
  </div>;
}
