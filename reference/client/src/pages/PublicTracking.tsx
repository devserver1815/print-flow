import { formatDate, statusNames } from "@/lib/production";
import { trpc } from "@/lib/trpc";
import { Check, Circle, Clock3, PackageCheck, SearchX } from "lucide-react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";
import { useRoute } from "wouter";

type PublicProgress = NonNullable<inferRouterOutputs<AppRouter>["orders"]["publicProgress"]>;

export default function PublicTracking() {
  const [, params] = useRoute("/track/:trackingCode");
  const trackingCode = params?.trackingCode?.toUpperCase() || "";
  const validCode = /^TRK-[A-Z0-9]{20}$/.test(trackingCode);
  const { data, isLoading, error } = trpc.orders.publicProgress.useQuery({ trackingCode }, { enabled: validCode, retry: false });

  return <main className="min-h-screen bg-[#f2eddf] px-4 py-10 sm:px-6"><div className="mx-auto max-w-2xl"><header className="border-b border-stone-900 pb-5"><p className="eyebrow text-stone-500">PRINTFLOW · CLIENT ORDER TRACKING</p><h1 className="mt-2 font-heading">Your project progress.</h1><p className="mt-3 text-sm leading-relaxed text-stone-600">This page shows only the production stage and order-completion status for the tracking code you scanned.</p></header>{!validCode ? <PublicMessage icon={<SearchX className="h-6 w-6" />} title="Tracking code not recognised." body="Please scan the QR code again or ask PrintFlow for the current tracking link." /> : isLoading ? <div className="mt-6 animate-pulse space-y-4"><div className="h-24 bg-stone-300/50" /><div className="h-52 bg-stone-300/30" /></div> : error || !data ? <PublicMessage icon={<SearchX className="h-6 w-6" />} title="No active tracking record found." body="The link may be incomplete or this job is no longer available for public tracking." /> : <ProgressContent progress={data} />}</div></main>;
}

function ProgressContent({ progress }: { progress: PublicProgress }) {
  const currentStage = progress.stages.find(stage => stage.code === progress.currentDepartment);
  const headline = progress.isCompleted ? "Your order is complete." : progress.status === "started" ? `${currentStage?.name || "Production"} is in progress.` : `Your order is waiting in ${currentStage?.name || "production"}.`;
  return <section className="mt-6"><article className="border border-stone-300 bg-white/55 p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow text-stone-500">PROJECT</p><h2 className="mt-2 font-display text-3xl tracking-[-.04em] text-stone-950">{progress.projectTitle}</h2></div><span className={`status-dot status-${progress.isCompleted ? "completed" : progress.status}`}>{progress.isCompleted ? "Completed" : statusNames[progress.status]}</span></div><div className="mt-5 border-t border-stone-300 pt-4"><p className="font-display text-2xl tracking-[-.03em]">{headline}</p><p className="mt-2 flex items-center gap-1.5 text-xs text-stone-500"><Clock3 className="h-3.5 w-3.5" />Last updated {formatDate(progress.updatedAt, true)}</p></div></article><article className="mt-5 border border-stone-300 bg-white/40 p-5"><p className="eyebrow text-stone-500">PRODUCTION JOURNEY</p><ol className="mt-5 space-y-0">{progress.stages.map((stage, index) => <li key={stage.code} className="relative flex gap-4 pb-6 last:pb-0"><span className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${stage.state === "completed" ? "border-emerald-700 bg-emerald-700 text-white" : stage.state === "current" ? "border-stone-950 bg-stone-950 text-white" : "border-stone-300 bg-[#f2eddf] text-stone-400"}`}>{stage.state === "completed" ? <Check className="h-4 w-4" /> : stage.state === "current" ? <PackageCheck className="h-4 w-4" /> : <Circle className="h-2.5 w-2.5" />}</span>{index < progress.stages.length - 1 ? <span className={`absolute left-[13px] top-7 h-[calc(100%-28px)] w-px ${stage.state === "completed" ? "bg-emerald-700" : "bg-stone-300"}`} /> : null}<div className="pt-1"><p className={`text-sm font-semibold ${stage.state === "upcoming" ? "text-stone-400" : "text-stone-950"}`}>{stage.name}</p><p className="mt-1 text-xs text-stone-500">{stage.state === "completed" ? "Completed" : stage.state === "current" ? progress.status === "started" ? "Currently in progress" : "Queued for production" : "Upcoming"}</p></div></li>)}</ol></article><p className="mt-5 text-center text-[10px] leading-relaxed text-stone-500">Tracking code: {progress.trackingCode} · Client contact details, files, prices, and internal production notes are not shown here.</p></section>;
}

function PublicMessage({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) { return <section className="mt-6 border border-stone-300 bg-white/55 p-6"><div className="text-stone-600">{icon}</div><h2 className="mt-4 font-display text-3xl tracking-[-.04em]">{title}</h2><p className="mt-3 text-sm leading-relaxed text-stone-600">{body}</p></section>; }
