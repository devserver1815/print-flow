import { ArrowUpRight, Clock3, Layers3, UserRound } from "lucide-react";
import { Link } from "wouter";
import type { Order } from "../../../drizzle/schema";
import { departmentNames, formatDate } from "@/lib/production";
import { DepartmentIcon } from "@/components/DepartmentIcon";
import { workerDisplay } from "@shared/orderWorkerDisplay";

type OrderWithWorker = Order & { assignedToName?: string | null; orderTypeName?: string | null };

export default function OrderCard({ order, showDepartment = false, departmentIconKey }: { order: OrderWithWorker; showDepartment?: boolean; departmentIconKey?: string | null }) {
  const priorityClass = {
    standard: "text-stone-500",
    rush: "text-amber-700",
    urgent: "text-rose-700",
  }[order.priority];

  return (
    <Link href={`/orders/${order.id}`} className="block group no-underline">
      <article className="order-card relative overflow-hidden p-5 transition-all duration-200">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow text-[9px] text-stone-500">{order.orderNumber}</p>
            <h3 className="mt-2 font-display text-[1.4rem] leading-[1.02] tracking-[-0.035em] text-stone-950 line-clamp-2">
              {order.projectTitle}
            </h3>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-stone-400 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </div>

        <div className="mt-5 border-t border-stone-300/80 pt-3.5 text-[11px] text-stone-600">
          <p className="truncate font-medium text-stone-800">{order.clientName}</p>
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 truncate"><Layers3 className="h-3 w-3" /> {order.quantity.toLocaleString()} units</span>
            <span className={`font-semibold capitalize ${priorityClass}`}>{order.priority}</span>
          </div>
          {showDepartment ? (
            <p className="mt-3 flex items-center gap-1.5 text-stone-500"><DepartmentIcon iconKey={departmentIconKey} className="h-3 w-3" /> {departmentNames[order.currentDepartment] || order.currentDepartment}</p>
          ) : null}
          {order.orderTypeName ? <p className="mt-2 flex items-center gap-1.5 text-stone-500"><Layers3 className="h-3 w-3" /> {order.orderTypeName}</p> : null}
          <p className="mt-2 flex items-center gap-1.5 text-stone-500"><UserRound className="h-3 w-3" /> {workerDisplay(order)}</p>
          <p className="mt-3 flex items-center gap-1.5 text-stone-500"><Clock3 className="h-3 w-3" /> बुझाउनुपर्ने मिति: {formatDate(order.dueDate)}</p>
        </div>
      </article>
    </Link>
  );
}
