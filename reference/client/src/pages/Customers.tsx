import { useAuth } from "@/_core/hooks/useAuth";
import ProductionShell from "@/components/ProductionShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, Building2, Loader2, Plus, Search, UserRound } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";

type CustomerForm = { companyName: string; contactPerson: string; pan: string; mobile: string; email: string; address: string };
const blankCustomer: CustomerForm = { companyName: "", contactPerson: "", pan: "", mobile: "", email: "", address: "" };

export function Customers() { return <ProductionShell><CustomerList /></ProductionShell>; }
export function NewCustomer() { return <ProductionShell><CustomerFormPage /></ProductionShell>; }

function CustomerList() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const { data: customers = [], isLoading } = trpc.customers.list.useQuery({ query }, { enabled: user?.role === "admin" });
  if (user?.role !== "admin") return <AdminRequired label="CUSTOMERS" />;
  return <div className="mx-auto max-w-6xl"><PageHeader eyebrow="CUSTOMER REGISTER" title="Customers." action={<Link href="/customers/new"><Button className="rounded-none bg-stone-950 text-[9px] tracking-[.12em] text-[#f7f2e8]"><Plus className="mr-1.5 h-3 w-3" />ADD CUSTOMER</Button></Link>} /><div className="mt-5 border-y border-stone-900 py-3"><Label className="sr-only">Search customers</Label><div className="relative max-w-xl"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" /><Input className="h-9 pl-8 text-xs" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search company, contact person, PAN, or mobile" /></div></div><section className="mt-4"><div className="hidden grid-cols-[minmax(0,1fr)_170px_150px_130px] gap-4 border-b border-stone-900 pb-2 text-[8px] font-semibold tracking-[.12em] text-stone-500 sm:grid"><span>CUSTOMER</span><span>CONTACT</span><span>PAN</span><span>MOBILE</span></div>{isLoading ? <div className="h-32 animate-pulse bg-stone-300/40" /> : customers.length ? customers.map(customer => <article key={customer.id} className="border-b border-stone-300 py-3 sm:grid sm:grid-cols-[minmax(0,1fr)_170px_150px_130px] sm:gap-4"><span className="min-w-0"><span className="flex items-center gap-2 font-display text-lg tracking-[-.03em] text-stone-950">{customer.companyName ? <Building2 className="h-3.5 w-3.5 text-stone-500" /> : <UserRound className="h-3.5 w-3.5 text-stone-500" />}{customer.companyName || customer.contactPerson}</span><span className="mt-0.5 block truncate text-[9px] text-stone-500">{customer.email || customer.address || "No email or address recorded"}</span></span><div className="mt-2 grid grid-cols-3 gap-3 sm:contents"><span className="text-xs text-stone-700"><b className="mb-1 block text-[8px] tracking-[.1em] text-stone-500 sm:hidden">CONTACT</b>{customer.contactPerson}</span><span className="text-xs text-stone-700"><b className="mb-1 block text-[8px] tracking-[.1em] text-stone-500 sm:hidden">PAN</b>{customer.pan || "—"}</span><span className="text-xs text-stone-700"><b className="mb-1 block text-[8px] tracking-[.1em] text-stone-500 sm:hidden">MOBILE</b>{customer.mobile || "—"}</span></div></article>) : <div className="py-12 text-center"><Building2 className="mx-auto h-4 w-4 text-stone-500" /><p className="mt-2 font-display text-xl">No customer record found.</p><Link href="/customers/new"><Button variant="outline" className="mt-4 rounded-none border-stone-900 text-[9px] tracking-[.12em]">ADD A CUSTOMER</Button></Link></div>}</section></div>;
}

function CustomerFormPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const create = trpc.customers.create.useMutation();
  const [form, setForm] = useState<CustomerForm>(blankCustomer);
  if (user?.role !== "admin") return <AdminRequired label="CUSTOMER CREATION" />;
  const change = (field: keyof CustomerForm, value: string) => setForm(current => ({ ...current, [field]: value }));
  const submit = async (event: React.FormEvent) => { event.preventDefault(); try { await create.mutateAsync(form); await utils.customers.list.invalidate(); toast.success("Customer record added."); setLocation("/customers"); } catch (error) { toast.error(error instanceof Error ? error.message : "Customer could not be saved."); } };
  return <div className="mx-auto max-w-4xl"><PageHeader eyebrow="CUSTOMER REGISTER" title="Add customer." /><form onSubmit={submit} className="mt-8 grid gap-7 border-t border-stone-900 pt-5 md:grid-cols-2"><CustomerField label="Company name"><Input value={form.companyName} onChange={e => change("companyName", e.target.value)} placeholder="Company / firm" /></CustomerField><CustomerField label="Contact person *"><Input value={form.contactPerson} onChange={e => change("contactPerson", e.target.value)} required placeholder="Contact person" /></CustomerField><CustomerField label="PAN"><Input value={form.pan} onChange={e => change("pan", e.target.value)} placeholder="PAN number" /></CustomerField><CustomerField label="Mobile"><Input value={form.mobile} onChange={e => change("mobile", e.target.value)} placeholder="Mobile number" /></CustomerField><CustomerField label="Email"><Input type="email" value={form.email} onChange={e => change("email", e.target.value)} placeholder="contact@example.com" /></CustomerField><CustomerField label="Address"><Input value={form.address} onChange={e => change("address", e.target.value)} placeholder="Address" /></CustomerField><div className="md:col-span-2 flex justify-end border-t border-stone-900 pt-5"><Button type="submit" disabled={create.isPending} className="rounded-none bg-stone-950 text-[10px] tracking-[.14em] text-[#f7f2e8]">{create.isPending ? <><Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />SAVING</> : <><Plus className="mr-2 h-3.5 w-3.5" />SAVE CUSTOMER</>}</Button></div></form></div>;
}

function PageHeader({ eyebrow, title, action }: { eyebrow: string; title: string; action?: React.ReactNode }) { return <><Link href="/" className="inline-flex items-center gap-2 text-[9px] font-semibold tracking-[.12em] text-stone-500 hover:text-stone-950"><ArrowLeft className="h-3 w-3" />OVERVIEW</Link><div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-b border-stone-900 pb-4"><div><p className="eyebrow text-stone-500">{eyebrow}</p><h1 className="mt-1 font-heading text-[clamp(1.85rem,3vw,2.65rem)] leading-[.95] tracking-[-.045em]">{title}</h1></div>{action}</div></>; }
function CustomerField({ label, children }: { label: string; children: React.ReactNode }) { return <div><Label className="mb-1.5 block text-[9px] font-semibold tracking-[.1em] text-stone-600">{label}</Label>{children}</div>; }
function AdminRequired({ label }: { label: string }) { return <div className="max-w-3xl border-t border-stone-900 pt-6"><p className="eyebrow text-stone-500">{label}</p><h1 className="mt-4 font-heading text-4xl tracking-[-.06em]">Administrator access required.</h1></div>; }
