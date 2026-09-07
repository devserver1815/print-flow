import { useAuth } from "@/_core/hooks/useAuth";
import { DepartmentIcon } from "@/components/DepartmentIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/production";
import { trpc } from "@/lib/trpc";
import { needsReassignmentConfirmation } from "@shared/kanbanRules";
import { workerDisplay } from "@shared/orderWorkerDisplay";
import type { Order } from "../../../drizzle/schema";
import { Check, MessageCircle, Play, Send, UserRound } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";

type BoardOrder = Order & { orderTypeName?: string | null };

export default function KanbanTaskCard({ order, departmentIconKey }: { order: BoardOrder; departmentIconKey?: string | null }) {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const { data: detail } = trpc.orders.get.useQuery({ orderId: order.id });
  const take = trpc.orders.take.useMutation({ onSuccess: () => { void utils.orders.list.invalidate(); void utils.orders.get.invalidate({ orderId: order.id }); toast.success("Task started."); }, onError: error => toast.error(error.message) });
  const updateStatus = trpc.orders.updateStatus.useMutation({ onSuccess: () => { void utils.orders.list.invalidate(); void utils.orders.get.invalidate({ orderId: order.id }); toast.success("Task completed and handed off."); }, onError: error => toast.error(error.message) });
  const comment = trpc.orders.comment.useMutation({ onSuccess: () => { setMessage(""); void utils.orders.get.invalidate({ orderId: order.id }); toast.success("Comment added."); }, onError: error => toast.error(error.message) });
  const [message, setMessage] = useState("");
  const canWork = user?.role === "admin" || user?.role === order.currentDepartment;
  const comments = detail?.activities.filter(item => item.activityType === "comment") ?? [];
  const latestAssignee = detail?.order.assignedToName || detail?.activities.find(item => item.activityType === "assignment")?.actorName || "another team member";
  const currentWorker = detail ? workerDisplay(detail.order) : workerDisplay(order);
  const isAssignedToAnotherUser = needsReassignmentConfirmation(order, user?.id);
  const startTask = () => { if (order.assignedToUserId && order.assignedToUserId !== user?.id && !window.confirm(`This task has already started by ${latestAssignee}. Do you want to reassign it to yourself?`)) return; take.mutate({ orderId: order.id }); };
  return <article className="kanban-task-card p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><span className="flex items-center gap-1.5 text-[8px] font-semibold tracking-[.12em] text-stone-500"><DepartmentIcon iconKey={departmentIconKey} className="h-3 w-3" />{order.orderNumber}</span><h3 className="mt-1 truncate font-sans text-sm font-semibold text-stone-950">{order.projectTitle}</h3><p className="mt-1 text-[10px] text-stone-600">{order.clientName} · बुझाउनुपर्ने मिति: {formatDate(order.dueDate)}</p>{order.orderTypeName ? <p className="mt-1 text-[9px] font-semibold text-stone-500">प्रकार: {order.orderTypeName}</p> : null}<p className="mt-1 flex items-center gap-1 text-[9px] text-stone-600"><UserRound className="h-3 w-3" />काम गर्ने: <b>{currentWorker}</b></p>{isAssignedToAnotherUser ? <p className="mt-1 text-[9px] font-semibold text-amber-800">Started by {latestAssignee}</p> : null}</div><span className="department-tag">{order.priority}</span></div><div className="mt-3 flex flex-wrap gap-2"><Link href={`/orders/${order.id}`} className="inline-flex h-7 items-center rounded-sm border border-sky-700 bg-sky-50 px-2 text-[8px] font-semibold tracking-[.1em] text-sky-900 no-underline hover:bg-sky-100">VIEW ORDER</Link>{canWork && order.status === "open" ? <Button type="button" onClick={startTask} disabled={take.isPending} className="h-7 rounded-sm bg-emerald-700 px-2 text-[8px] tracking-[.1em] text-white hover:bg-emerald-800"><Play className="mr-1 h-3 w-3" />START ORDER</Button> : null}{canWork && order.status === "started" && isAssignedToAnotherUser ? <Button type="button" onClick={startTask} disabled={take.isPending} className="h-7 rounded-sm bg-amber-700 px-2 text-[8px] tracking-[.1em] text-white hover:bg-amber-800">REASSIGN TO ME</Button> : null}{canWork && order.status === "started" && !isAssignedToAnotherUser ? <Button type="button" onClick={() => updateStatus.mutate({ orderId: order.id, status: "completed" })} disabled={updateStatus.isPending} className="h-7 rounded-sm bg-violet-700 px-2 text-[8px] tracking-[.1em] text-white hover:bg-violet-800"><Check className="mr-1 h-3 w-3" />MARK COMPLETED</Button> : null}</div><div className="mt-3 border-t border-stone-300 pt-2"><p className="flex items-center gap-1 text-[8px] font-semibold tracking-[.1em] text-stone-500"><MessageCircle className="h-3 w-3" />COMMENTS {comments.length ? `(${comments.length})` : ""}</p>{comments.length ? <div className="mt-2 max-h-24 space-y-1 overflow-auto">{comments.slice(0, 3).map(item => <p key={item.id} className="text-[10px] leading-snug text-stone-700"><UserRound className="mr-1 inline h-2.5 w-2.5 text-stone-500" /><b>{item.actorName || "Team"}:</b> {item.message}</p>)}</div> : <p className="mt-1 text-[10px] text-stone-500">No comments yet.</p>}<form onSubmit={event => { event.preventDefault(); if (message.trim()) comment.mutate({ orderId: order.id, message: message.trim() }); }} className="mt-2 flex gap-1"><Input value={message} onChange={event => setMessage(event.target.value)} className="h-7 min-w-0 border-stone-300 bg-transparent px-2 text-[10px]" placeholder="Write a comment" /><Button type="submit" disabled={!message.trim() || comment.isPending} variant="outline" className="h-7 rounded-none border-stone-500 px-2"><Send className="h-3 w-3" /></Button></form></div></article>;
}
