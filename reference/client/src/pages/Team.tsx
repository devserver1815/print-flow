import { useAuth } from "@/_core/hooks/useAuth";
import ProductionShell from "@/components/ProductionShell";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { initials } from "@/lib/production";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, UsersRound } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";

export default function Team() { return <ProductionShell><TeamContent /></ProductionShell>; }
function TeamContent() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const { data: members, isLoading } = trpc.team.list.useQuery(undefined, { enabled: user?.role === "admin" });
  const { data: workflow = [] } = trpc.settings.departments.useQuery();
  const updateRole = trpc.team.updateRole.useMutation({ onSuccess: () => { void utils.team.list.invalidate(); toast.success("Team role updated."); }, onError: error => toast.error(error.message) });
  if (user?.role !== "admin") return <div className="max-w-3xl border-t border-stone-900 pt-6"><p className="eyebrow text-stone-500">TEAM ROLES</p><h1 className="mt-4 font-heading text-4xl tracking-[-.06em]">Administrator access required.</h1></div>;
  return <div className="mx-auto max-w-5xl"><Link href="/" className="inline-flex items-center gap-2 text-[10px] font-semibold tracking-[.14em] text-stone-500 hover:text-stone-950"><ArrowLeft className="h-3.5 w-3.5" />OVERVIEW</Link><div className="mt-7 border-y border-stone-900 py-5"><p className="eyebrow text-stone-500">USER ACCESS</p><h1 className="mt-2 font-heading text-[clamp(3rem,5vw,4.8rem)] leading-[.82] tracking-[-.065em]">The studio <i className="font-normal">team.</i></h1></div><section className="mt-8"><div className="grid grid-cols-[minmax(0,1fr)_160px] gap-5 border-t border-stone-900 py-3 text-[9px] font-semibold tracking-[.14em] text-stone-500"><span>TEAM MEMBER</span><span>ROLE</span></div>{isLoading ? <div className="h-44 animate-pulse bg-stone-300/60" /> : members?.length ? members.map(member => <div key={member.id} className="grid grid-cols-[minmax(0,1fr)_160px] items-center gap-5 border-t border-stone-300 py-4"><div className="flex min-w-0 items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center border border-stone-900 font-display text-sm">{initials(member.name)}</span><span className="min-w-0"><span className="block truncate font-display text-xl tracking-[-.035em] text-stone-950">{member.name || "Unnamed member"}</span><span className="mt-1 block truncate text-[10px] text-stone-500">{member.email || "No email available"}</span></span></div><Select value={member.role} onValueChange={role => updateRole.mutate({ userId: member.id, role })}><SelectTrigger className="rounded-none border-stone-400 bg-transparent text-xs capitalize"><SelectValue /></SelectTrigger><SelectContent className="rounded-none bg-[#f7f2e8]"><SelectItem value="admin">Administrator</SelectItem>{workflow.map(department => <SelectItem key={department.id} value={department.code}>{department.name}</SelectItem>)}</SelectContent></Select></div>) : <div className="border-t border-stone-300 py-12 text-center"><UsersRound className="mx-auto h-5 w-5 text-stone-500" /><p className="mt-3 text-sm text-stone-500">Team members appear here after their first sign in.</p></div>}</section></div>;
}
