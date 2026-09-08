import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Clock, Package, Search, UserCheck, UserMinus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, Department, JobOrder } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { PageHeader } from '../../components/PageHeader';
import { getDueTiming } from '../../utils/dueTiming';
import { toNepaliDigits } from '../../locales/i18n';

const priorityRank: Record<string, number> = { urgent: 0, rush: 1, standard: 2 };
const defaultDepartments: Department[] = [
  { id: 'design', code: 'design', nameNepali: 'डिजाइन', iconKey: '', color: '#dbeafe', sortOrder: 1, isActive: true },
  { id: 'print', code: 'print', nameNepali: 'प्रेस', iconKey: '', color: '#dcfce7', sortOrder: 2, isActive: true },
  { id: 'post-print', code: 'post_print', nameNepali: 'फिनिसिङ', iconKey: '', color: '#fef3c7', sortOrder: 3, isActive: true },
  { id: 'delivery', code: 'delivery', nameNepali: 'डेलिभरी', iconKey: '', color: '#fce7f3', sortOrder: 4, isActive: true },
];

const orderSort = (a: JobOrder, b: JobOrder) => {
  const deadline = Date.parse(a.deliveryDate || '9999-12-31') - Date.parse(b.deliveryDate || '9999-12-31');
  if (deadline) return deadline;
  return (priorityRank[a.priority || 'standard'] ?? 2) - (priorityRank[b.priority || 'standard'] ?? 2);
};

export function ProductionMapPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<JobOrder | null>(null);
  const { data: orders = [], isLoading, refetch } = useQuery({ queryKey: ['orders'], queryFn: api.getOrders });
  const { data: storedDepartments = [] } = useQuery({ queryKey: ['departments'], queryFn: api.getDepartments });
  const departments = (storedDepartments.length ? storedDepartments : defaultDepartments).filter(item => item.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  const refresh = () => { queryClient.invalidateQueries({ queryKey: ['orders'] }); queryClient.invalidateQueries({ queryKey: ['order'] }); };
  const takeTask = useMutation({ mutationFn: api.takeOrderOwnership, onSuccess: (order) => { refresh(); setSelected(order); } });
  const dropTask = useMutation({ mutationFn: api.dropOrderOwnership, onSuccess: (order) => { refresh(); setSelected(order); } });
  const moveTask = useMutation({ mutationFn: ({ id, departmentCode }: { id: string; departmentCode: string }) => api.moveOrderToDepartment(id, departmentCode), onSuccess: () => { refresh(); setSelected(null); } });
  const isAdmin = user?.role === 'admin';
  const visibleOrders = useMemo(() => orders.filter(order => order.stage !== 'सम्पन्न' && `${order.orderNumber} ${order.jobTitle} ${order.customerName}`.toLowerCase().includes(search.toLowerCase())), [orders, search]);
  const ordersFor = (department: Department) => visibleOrders.filter(order => order.currentDepartmentCode === department.code).sort(orderSort);
  const nextDepartment = selected ? departments[departments.findIndex(item => item.code === selected.currentDepartmentCode) + 1] : undefined;

  return <div className="space-y-4">
    <PageHeader title="उत्पादन बोर्ड" subtitle="विभाग क्रम, प्राथमिकता र डेलिभरी मितिअनुसार काम" action={<Button variant="outline" size="sm" onClick={() => refetch()}>ताजा गर्नुहोस्</Button>} />
    <div className="flex flex-wrap items-center gap-3 border border-stone-200 bg-white px-3 py-2.5"><span className="bg-stone-900 px-2.5 py-1.5 text-xs font-bold text-white">सक्रिय {toNepaliDigits(visibleOrders.length)}</span>{departments.map(department => <span key={department.id} className="text-xs text-stone-600">{department.nameNepali}: <strong>{toNepaliDigits(ordersFor(department).length)}</strong></span>)}<label className="relative ml-auto min-w-[220px] flex-1 sm:max-w-xs"><Search className="absolute left-2.5 top-2 h-4 w-4 text-stone-400" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="अर्डर वा काम खोज्नुहोस्" className="w-full border-0 bg-transparent py-1.5 pl-8 text-xs outline-none" /></label></div>
    <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${Math.max(1, departments.length)}, minmax(250px, 1fr))` }}>
      {departments.map((department, index) => { const stageOrders = ordersFor(department); return <section key={department.id} className="flex min-h-[560px] flex-col border border-stone-300" style={{ backgroundColor: department.color || '#f8fafc' }}><header className="border-b-4 border-stone-900 bg-white/70 p-3"><div className="flex items-center justify-between"><div><h2 className="text-sm font-black">{toNepaliDigits(index + 1)}. {department.nameNepali}</h2><p className="text-[10px] text-stone-500">{department.code}</p></div><Badge variant={stageOrders.length ? 'teal' : 'slate'}>{toNepaliDigits(stageOrders.length)}</Badge></div></header><div className="flex-1 space-y-2 overflow-y-auto p-2.5">{isLoading ? <p className="p-4 text-center text-xs text-stone-500">लोड हुँदैछ...</p> : stageOrders.length ? stageOrders.map(order => <TaskCard key={order.id} order={order} currentUserId={user?.id} onOpen={() => setSelected(order)} onTake={() => takeTask.mutate(order.id)} onDrop={() => dropTask.mutate(order.id)} pending={takeTask.isPending || dropTask.isPending} />) : <div className="border border-dashed border-stone-300 bg-white/80 p-6 text-center text-xs text-stone-400">यस विभागमा काम छैन</div>}</div></section>; })}
    </div>
    <Modal isOpen={!!selected} onClose={() => setSelected(null)} title={selected?.orderNumber || 'अर्डर'}>{selected && <div className="space-y-4"><div className="flex items-start justify-between gap-3"><div><h3 className="text-lg font-bold">{selected.jobTitle}</h3><p className="mt-1 text-xs text-stone-500">{selected.customerName} · {toNepaliDigits(selected.quantity)} थान · {selected.paperType}</p></div><Badge variant="slate">{selected.stage}</Badge></div><div className="grid grid-cols-2 gap-3 border-y border-stone-200 py-3 text-xs"><p><span className="block text-stone-500">डेलिभरी</span><strong>{selected.deliveryDate || 'तोकिएको छैन'}</strong></p><p><span className="block text-stone-500">जिम्मेवारी</span><strong>{selected.assignedToEmployee?.nameNepali || 'लिइएको छैन'}</strong></p></div><div className="flex flex-wrap gap-2"><Link to={`/orders/${selected.id}`}><Button size="sm">विस्तृत विवरण</Button></Link><Link to={`/order-status/${encodeURIComponent(selected.orderNumber)}`}><Button size="sm" variant="outline">स्थिति पृष्ठ</Button></Link>{isAdmin && nextDepartment && selected.assignedToEmployeeId === user?.id && <Button size="sm" variant="outline" icon={<ArrowRight size={14} />} disabled={moveTask.isPending} onClick={() => moveTask.mutate({ id: selected.id, departmentCode: nextDepartment.code })}>{nextDepartment.nameNepali} मा पठाउनुहोस्</Button>}{isAdmin && nextDepartment && selected.assignedToEmployeeId !== user?.id && <p className="self-center text-xs text-stone-500">अर्को चरणमा पठाउन पहिले यो काम लिनुहोस्।</p>}</div></div>}</Modal>
  </div>;
}

function TaskCard({ order, currentUserId, onOpen, onTake, onDrop, pending }: { order: JobOrder; currentUserId?: string; onOpen: () => void; onTake: () => void; onDrop: () => void; pending: boolean }) {
  const due = getDueTiming(order.deliveryDate);
  const pickedByMe = !!currentUserId && order.assignedToEmployeeId === currentUserId;
  const picked = !!order.assignedToEmployeeId;
  return <article className="border border-stone-300 bg-white p-3 shadow-xs"><button onClick={onOpen} className="w-full text-left"><div className="flex items-start justify-between gap-2"><span className="font-mono text-[11px] font-black">{order.orderNumber}</span>{order.priority === 'urgent' && <Badge variant="rose">जरुरी</Badge>}{order.priority === 'rush' && <Badge variant="amber">छिटो</Badge>}</div><h3 className="mt-1 line-clamp-2 text-sm font-bold leading-5">{order.jobTitle}</h3><div className="mt-3 flex items-center justify-between border-t border-stone-100 pt-2 text-[11px]"><span className="inline-flex items-center gap-1 text-stone-600"><Package size={12} />{toNepaliDigits(order.quantity)}</span><span className={`inline-flex items-center gap-1 font-semibold ${due.tone}`}><Clock size={12} />{due.label}</span></div></button><div className="mt-2 border-t border-stone-100 pt-2">{pickedByMe ? <Button size="sm" variant="outline" className="w-full" icon={<UserMinus size={13} />} disabled={pending} onClick={onDrop}>काम छोड्नुहोस्</Button> : picked ? <p className="flex items-center gap-1 text-[11px] font-semibold text-teal-700"><UserCheck size={13} />लिइएको काम</p> : <Button size="sm" variant="primary" className="w-full" icon={<UserCheck size={13} />} disabled={pending} onClick={onTake}>काम लिनुहोस्</Button>}</div></article>;
}
