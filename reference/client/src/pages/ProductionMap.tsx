import { useAuth } from "@/_core/hooks/useAuth";
import { DepartmentIcon } from "@/components/DepartmentIcon";
import OrderCard from "@/components/OrderCard";
import ProductionShell from "@/components/ProductionShell";
import { departmentName } from "@/lib/production";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, Gauge } from "lucide-react";
import { Link } from "wouter";

export default function ProductionMap() { return <ProductionShell><ProductionMapContent /></ProductionShell>; }

function ProductionMapContent() {
  const { user } = useAuth();
  const { data: orders = [], isLoading } = trpc.orders.list.useQuery();
  const { data: departments = [] } = trpc.settings.departments.useQuery();
  if (user?.role !== "admin") return <div className="max-w-3xl border-t border-stone-900 pt-6"><p className="eyebrow text-stone-500">PRODUCTION MAP</p><h1 className="mt-4 font-heading">Administrator access required.</h1></div>;
  return <div className="mx-auto max-w-[1700px]"><Link href="/" className="inline-flex items-center gap-2 text-[9px] font-semibold tracking-[.12em] text-stone-500 hover:text-stone-950"><ArrowLeft className="h-3 w-3" />OVERVIEW</Link><div className="mt-5 flex items-end justify-between border-y border-stone-900 py-4"><div><p className="eyebrow text-stone-500">ADMINISTRATOR’S KANBAN</p><h1 className="mt-1 font-heading">Production map.</h1></div><Gauge className="h-5 w-5 text-stone-600" /></div>{isLoading ? <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map(item => <div key={item} className="h-72 animate-pulse bg-stone-300/40" />)}</div> : <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">{departments.map(department => { const queue = orders.filter(order => order.currentDepartment === department.code && order.status !== "completed"); const started = queue.filter(order => order.status === "started"); const open = queue.filter(order => order.status === "open"); return <section key={department.id} className="border border-stone-300 p-3" style={{ backgroundColor: `${department.color}1F` }}><div className="flex items-start justify-between gap-3 border-b border-stone-400 pb-2"><div><h2 className="flex items-center gap-2 font-display text-xl"><DepartmentIcon iconKey={department.iconKey} className="h-4 w-4" />{department.name}</h2><p className="mt-1 text-[9px] text-stone-600">{open.length} open · {started.length} in progress</p></div><span className={`department-tag ${queue.length ? "border-amber-700 text-amber-800" : ""}`}>{queue.length ? `${queue.length} STUCK` : "CLEAR"}</span></div><div className="mt-3 space-y-2">{queue.length ? queue.map(order => <OrderCard key={order.id} order={order} departmentIconKey={department.iconKey} />) : <p className="py-6 text-center text-xs text-stone-500">No active order in {departmentName(department.code)}.</p>}</div></section>; })}</div>}</div>;
}
