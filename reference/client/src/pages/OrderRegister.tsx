import { useAuth } from "@/_core/hooks/useAuth";
import { DepartmentIcon } from "@/components/DepartmentIcon";
import ProductionShell from "@/components/ProductionShell";
import { Input } from "@/components/ui/input";
import { departmentName, formatDate, statusNames } from "@/lib/production";
import { trpc } from "@/lib/trpc";
import { dueDateLabel } from "@shared/dueDateDisplay";
import { workerDisplay } from "@shared/orderWorkerDisplay";
import { Archive, ArrowLeft, CheckCircle2, ListChecks, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useRoute } from "wouter";

export default function OrderRegister() { return <ProductionShell><OrderRegisterContent /></ProductionShell>; }
function OrderRegisterContent() {
  const { user } = useAuth();
  const [isCompleted] = useRoute("/completed-orders");
  const title = isCompleted ? "Completed orders" : "All orders";
  const { data: workflow = [] } = trpc.settings.departments.useQuery();
  const { data: all = [], isLoading } = trpc.orders.list.useQuery(undefined, { enabled: !isCompleted });
  const { data: completed = [] } = trpc.orders.completedDelivery.useQuery(undefined, { enabled: Boolean(isCompleted) });
  const [search, setSearch] = useState("");
  const orders = isCompleted ? completed : all;
  const filtered = useMemo(() => orders.filter(order => `${order.orderNumber} ${order.projectTitle} ${order.clientName}`.toLowerCase().includes(search.trim().toLowerCase())), [orders, search]);
  const surfaceClass = isCompleted ? "bg-emerald-950/[.055] ring-1 ring-emerald-900/10" : "bg-white/40 ring-1 ring-stone-900/5";
  const headerIcon = isCompleted ? <Archive className="h-5 w-5 text-emerald-800" /> : <ListChecks className="h-5 w-5 text-stone-700" />;
  return <div className="mx-auto max-w-6xl"><Link href="/" className="inline-flex items-center gap-2 text-[9px] font-semibold tracking-[.12em] text-stone-500 hover:text-stone-950"><ArrowLeft className="h-3 w-3" />OVERVIEW</Link><div className="mt-4 flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow text-stone-500">{isCompleted ? "DELIVERY ARCHIVE" : "ORGANIZATION REGISTER"}</p><h1 className="mt-1 flex items-center gap-2 font-heading">{headerIcon}{title}</h1></div><div className="relative w-full max-w-xs"><Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" /><Input value={search} onChange={event => setSearch(event.target.value)} className="h-8 bg-white/60 pl-8 text-xs" placeholder="Search order or client" /></div></div><div className={`mt-5 overflow-x-auto rounded-sm p-3 sm:p-4 ${surfaceClass}`}><table className="order-register-table w-full min-w-[790px] text-left"><thead><tr className="text-[9px] font-semibold tracking-[.14em] text-stone-500"><th className="pb-2">ORDER</th><th className="pb-2">CLIENT</th><th className="pb-2">DEPARTMENT</th><th className="pb-2">WORKER</th><th className="pb-2">STATUS</th><th className="pb-2 text-right">बुझाउने मिति</th></tr></thead><tbody>{isLoading ? <tr><td colSpan={6} className="py-10 text-center text-sm text-stone-500">Loading orders…</td></tr> : filtered.map(order => { const department = workflow.find(item => item.code === order.currentDepartment); return <tr key={order.id} className={isCompleted ? "group hover:bg-emerald-900/[.06]" : "group hover:bg-stone-950/[.035]"}><td className="py-3"><Link href={`/orders/${order.id}`} className="font-display text-lg text-stone-950">{order.projectTitle}</Link><span className="ml-2 text-[9px] text-stone-500">{order.orderNumber}</span></td><td className="py-3 text-xs text-stone-700">{order.clientName}</td><td className="py-3"><span className="inline-flex items-center gap-1.5 department-tag"><DepartmentIcon iconKey={department?.iconKey} className="h-3 w-3" />{departmentName(order.currentDepartment)}</span></td><td className="py-3 text-xs font-medium text-stone-700">{workerDisplay(order)}</td><td className="py-3"><span className={`status-dot status-${order.status}`}>{statusNames[order.status]}</span></td><td className="py-3 text-right text-xs text-stone-600" title={formatDate(order.dueDate)}>{dueDateLabel(order.dueDate)}</td></tr>})}{!isLoading && !filtered.length ? <tr><td colSpan={6} className="py-10 text-center text-sm text-stone-500">No orders match this view.</td></tr> : null}</tbody></table></div>{isCompleted ? <p className="mt-4 flex items-center gap-1.5 text-[10px] text-emerald-900/70"><CheckCircle2 className="h-3.5 w-3.5" />Final delivery jobs are retained here after completion.</p> : <p className="mt-4 flex items-center gap-1.5 text-[10px] text-stone-500"><ListChecks className="h-3.5 w-3.5" />All active and completed jobs are visible in one register.</p>}</div>;
}
