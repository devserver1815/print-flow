import { useAuth } from "@/_core/hooks/useAuth";
import KanbanTaskCard from "@/components/KanbanTaskCard";
import ProductionShell from "@/components/ProductionShell";
import { Button } from "@/components/ui/button";
import { departmentName, statusNames } from "@/lib/production";
import { trpc } from "@/lib/trpc";
import { DepartmentBoardSurface } from "@/components/DepartmentBoardSurface";
import { DepartmentIcon } from "@/components/DepartmentIcon";
import { ordersForDepartment } from "@shared/kanbanRules";
import { boardColumnClass, boardStatuses } from "@shared/boardLayout";
import { ArrowLeft, LayoutList, Plus } from "lucide-react";
import { Link, useRoute } from "wouter";

export default function DepartmentBoard() { return <ProductionShell><BoardContent /></ProductionShell>; }

function BoardContent() {
  const { user } = useAuth();
  const [, params] = useRoute("/board/:department");
  const requested = params?.department;
  const { data: workflow = [] } = trpc.settings.departments.useQuery();
  const department = workflow.some(item => item.code === requested) ? requested ?? null : workflow[0]?.code ?? null;
  const { data: allOrders, isLoading } = trpc.orders.list.useQuery();

  if (!department) return <NoBoardAccess />;
  const departmentMeta = workflow.find(item => item.code === department);
  const queue = ordersForDepartment(allOrders ?? [], department);
  const statusGroups = boardStatuses();
  const gridColumns = boardColumnClass();
  return (
    <DepartmentBoardSurface departmentCode={department} className="mx-auto max-w-[1650px]">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-3">
        <div><Link href="/" className="inline-flex items-center gap-2 text-[9px] font-semibold tracking-[.12em] text-stone-500 hover:text-stone-950"><ArrowLeft className="h-3 w-3" />OVERVIEW</Link><p className="eyebrow mt-4 text-stone-500">SHARED DEPARTMENT QUEUE</p><h1 className="mt-1 flex items-center gap-2 font-heading text-[clamp(1.85rem,3vw,2.65rem)] leading-[.95] tracking-[-.045em]"><DepartmentIcon iconKey={departmentMeta?.iconKey} className="h-5 w-5" />{departmentName(department)} <i className="font-normal">board.</i></h1></div>
        {user?.role === "admin" ? <Link href="/orders/new"><Button className="rounded-none bg-stone-950 text-[10px] tracking-[.15em] text-[#f7f2e8]"><Plus className="mr-2 h-3.5 w-3.5" />NEW ORDER</Button></Link> : null}
      </div>

      <nav className="mt-2 flex flex-wrap gap-x-4 gap-y-2">{workflow.map(item => <Link key={item.id} href={`/board/${item.code}`} className={`inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[.14em] ${item.code === department ? "text-stone-950 underline decoration-1 underline-offset-4" : "text-stone-500 hover:text-stone-950"}`}><DepartmentIcon iconKey={item.iconKey} className="h-3.5 w-3.5" />{item.name.toUpperCase()}</Link>)}</nav>

      {isLoading ? <div className={`mt-6 grid gap-4 ${gridColumns}`}>{statusGroups.map(status => <div key={status} className="h-72 animate-pulse bg-stone-300/60" />)}</div> : <section className={`mt-6 grid gap-5 ${gridColumns}`}>{statusGroups.map(status => {
        const jobs = queue.filter(order => order.status === status);
        return <div key={status} className="min-w-0"><div className="flex items-center justify-between"><h2 className="font-display text-3xl tracking-[-.05em]">{statusNames[status]}</h2><span className="flex h-6 min-w-6 items-center justify-center rounded-full border border-stone-400 px-1.5 text-[10px] font-semibold text-stone-600">{jobs.length}</span></div><p className="mt-1 text-[10px] text-stone-500">{status === "open" ? "Ready for review or start" : status === "started" ? "In production" : department === "delivery" ? "Finished and delivered" : "Moved to the next stage"}</p><div className="mt-3 space-y-2">{jobs.length ? jobs.map(job => <KanbanTaskCard key={job.id} order={job} departmentIconKey={departmentMeta?.iconKey} />) : <div className="min-h-24 border border-dashed border-stone-400 px-4 py-5 text-center text-xs leading-relaxed text-stone-500">No {statusNames[status].toLowerCase()} jobs in this queue.</div>}</div></div>;
      })}</section>}
      <div className="mt-12 flex items-center gap-2 text-[10px] text-stone-500"><LayoutList className="h-3.5 w-3.5" />Marking a job completed moves it automatically to the next department.</div>
    </DepartmentBoardSurface>
  );
}

function NoBoardAccess() { return <div className="max-w-3xl border-t border-stone-900 pt-6"><p className="eyebrow text-stone-500">DEPARTMENT QUEUE</p><h1 className="mt-4 font-heading text-4xl tracking-[-.06em]">No board is assigned.</h1></div>; }
