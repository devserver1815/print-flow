import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Calendar, CheckCircle2, ClipboardList, Copy, ExternalLink, FileText, Package, Printer, Share2, User, UserCheck } from 'lucide-react';
import { api } from '../../services/api';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { toNepaliDigits } from '../../locales/i18n';

const stageLabels = ['नयाँ', 'डिजाइन', 'प्लेट', 'छपाई', 'फिनिसिङ', 'सम्पन्न'];

export function JobOrderDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState('');
  const { data: order, isLoading, error } = useQuery({ queryKey: ['order', id], queryFn: () => api.getOrderById(id), enabled: Boolean(id) });
  const { data: activities = [] } = useQuery({ queryKey: ['order-activities', id], queryFn: () => api.getOrderActivities(id), enabled: Boolean(id) });
  const ownership = useMutation({ mutationFn: () => api.takeOrderOwnership(id), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['order', id] }); queryClient.invalidateQueries({ queryKey: ['orders'] }); queryClient.invalidateQueries({ queryKey: ['order-activities', id] }); } });
  const addNote = useMutation({ mutationFn: () => api.addOrderNote(id, note), onSuccess: () => { setNote(''); queryClient.invalidateQueries({ queryKey: ['order-activities', id] }); } });
  const shareUrl = order && typeof window !== 'undefined' ? `${window.location.origin}/public/order-status/${encodeURIComponent(order.orderNumber)}` : '';
  const copyShare = async () => { if (!shareUrl) return; await navigator.clipboard.writeText(shareUrl); setCopied(true); setTimeout(() => setCopied(false), 1600); };

  if (isLoading) return <div className="p-8 text-sm text-stone-500">अर्डर विवरण लोड हुँदैछ...</div>;
  if (error || !order) return <div className="p-8"><Card className="p-6">अर्डर फेला परेन।</Card></div>;
  const current = Math.max(0, stageLabels.indexOf(order.stage));
  const details = order.extraProductionDetails || {};

  return <div className="space-y-5 print:space-y-3">
    <div className="print:hidden"><Link to="/production-map" className="inline-flex items-center gap-1 text-xs font-semibold text-stone-600 hover:text-stone-900"><ArrowLeft size={14} /> उत्पादन बोर्डमा फर्कनुहोस्</Link></div>
    <section className="border-t-4 border-teal-500 bg-stone-950 p-5 text-white shadow-sm print:border-stone-900 print:bg-white print:text-stone-900">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div><div className="flex items-center gap-2"><span className="font-mono text-xs">{order.orderNumber}</span><Badge variant="slate">{order.priority || 'standard'}</Badge></div><h1 className="mt-3 text-xl font-black sm:text-3xl">{order.jobTitle}</h1><div className="mt-3 flex flex-wrap gap-4 text-xs text-stone-300 print:text-stone-700"><span className="inline-flex items-center gap-1"><Package size={14} /> {toNepaliDigits(order.quantity)} थान</span><span className="inline-flex items-center gap-1"><FileText size={14} /> {order.paperType}</span><span className="inline-flex items-center gap-1"><Calendar size={14} /> {order.deliveryDate || 'मिति छैन'}</span></div></div>
        <div className="min-w-52 border border-stone-700 bg-stone-900 p-4 print:border-stone-300 print:bg-stone-50"><p className="text-[10px] uppercase tracking-wider text-stone-400">हालको उत्पादन चरण</p><p className="mt-1 text-lg font-bold text-teal-300 print:text-teal-800">{order.stage}</p><p className="mt-2 text-xs text-stone-400">{order.assignedToEmployee?.nameNepali ? `${order.assignedToEmployee.nameNepali} जिम्मेवार` : 'अहिलेसम्म जिम्मेवारी लिइएको छैन'}</p></div>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-1 border-t border-stone-800 pt-4 text-[10px] sm:grid-cols-6">{stageLabels.map((stage, index) => <div key={stage} className={index <= current ? 'font-bold text-teal-300 print:text-teal-800' : 'text-stone-500'}>{index < current ? '●' : index === current ? '◉' : '○'} {stage}</div>)}</div>
    </section>

    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_310px]">
      <div className="space-y-5">
        <div className="grid gap-5 md:grid-cols-2">
          <Card title="उत्पादन विवरण" subtitle="काम सुरु गर्न आवश्यक विवरण" className="p-5"><div className="space-y-3 text-sm"><Detail label="अर्डर प्रकार" value="प्रिन्ट अर्डर" /><Detail label="मेसिन" value={details.machine || details.machineName || 'तोकिएको छैन'} /><Detail label="फिनिसिङ" value={details.finishing || 'तोकिएको छैन'} /><Detail label="निर्देशन" value={details.designInstructions || order.notes || 'तोकिएको छैन'} /></div></Card>
          <Card title="ग्राहक र डेलिभरी" subtitle="सम्पर्क तथा बुझाउने विवरण" className="p-5"><div className="space-y-3 text-sm"><Detail label="ग्राहक" value={order.customerName} /><Detail label="फोन" value={order.phone || order.customer?.mobile || 'तोकिएको छैन'} /><Detail label="ठेगाना" value={order.customer?.address || 'तोकिएको छैन'} /><Detail label="डेलिभरी मिति" value={order.deliveryDate || 'तोकिएको छैन'} /></div></Card>
        </div>
        <Card title="उत्पादन सामग्री" subtitle="अर्डरको काम र प्राविधिक विवरण" className="p-5"><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="border-b border-stone-300 text-stone-500"><tr><th className="p-2">विवरण</th><th className="p-2">कागज / GSM</th><th className="p-2">परिमाण</th></tr></thead><tbody>{(order.productionItems?.length ? order.productionItems : [{ description: order.jobTitle, paper: order.paperType, quantity: order.quantity }]).map((item: any, index: number) => <tr key={index} className="border-b border-stone-100"><td className="p-2 font-medium">{item.description || item.title || order.jobTitle}</td><td className="p-2">{item.paper || order.paperType}</td><td className="p-2">{toNepaliDigits(item.quantity || order.quantity)}</td></tr>)}</tbody></table></div></Card>
      </div>
      <aside className="space-y-5 print:hidden">
        <Card title="कार्य केन्द्र" subtitle={`हाल: ${order.stage}`} className="p-5"><div className="space-y-2"><Button className="w-full" variant="primary" icon={<UserCheck size={15} />} onClick={() => ownership.mutate()} disabled={ownership.isPending}>{ownership.isPending ? 'लिँदैछ...' : 'यो कामको जिम्मेवारी लिनुहोस्'}</Button><Button className="w-full" variant="outline" icon={<Printer size={15} />} onClick={() => window.print()}>प्रिन्ट / PDF डाउनलोड</Button><Link className="block" to={`/order-status/${encodeURIComponent(order.orderNumber)}`}><Button className="w-full" variant="outline" icon={<ClipboardList size={15} />}>आन्तरिक स्थिति पृष्ठ</Button></Link></div></Card>
        <Card title="सार्वजनिक ट्र्याकिङ" subtitle="ग्राहकले सुरक्षित रूपमा प्रगति हेर्न सक्छन्" className="p-5"><p className="break-all font-mono text-[10px] text-stone-600">{shareUrl}</p><div className="mt-3 flex gap-2"><Button size="sm" variant="outline" icon={copied ? <CheckCircle2 size={14} /> : <Copy size={14} />} onClick={() => void copyShare()}>{copied ? 'कपी भयो' : 'कपी'}</Button><a href={shareUrl} target="_blank" rel="noreferrer"><Button size="sm" variant="outline" icon={<ExternalLink size={14} />}>खोल्नुहोस्</Button></a></div></Card>
        <Card title="उत्पादन गतिविधि" className="p-5"><div className="mb-4 space-y-2"><textarea value={note} onChange={event => setNote(event.target.value)} placeholder="टोली टिप्पणी थप्नुहोस्..." className="min-h-20 w-full border border-stone-300 p-2 text-xs outline-none focus:border-teal-600" /><Button size="sm" variant="outline" disabled={!note.trim() || addNote.isPending} onClick={() => addNote.mutate()}>टिप्पणी सुरक्षित गर्नुहोस्</Button></div><div className="space-y-3">{activities.slice().reverse().map(activity => <div key={activity.id} className="border-l-2 border-teal-500 pl-3 text-xs"><p className="font-semibold">{activity.message}</p><p className="mt-1 text-stone-500">{activity.actorName || 'प्रणाली'} · {new Date(activity.createdAt).toLocaleString()}</p></div>)}</div></Card>
      </aside>
    </div>
  </div>;
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) { return <div><p className="text-[10px] font-bold uppercase tracking-wide text-stone-500">{label}</p><p className="mt-0.5 font-medium text-stone-900">{value}</p></div>; }
