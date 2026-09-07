export type DueTiming = { label: string; tone: string; surface: string; category: "overdue" | "today" | "soon" | "scheduled" | "unscheduled" };

export function getDueTiming(value: Date | string | null, now = new Date()): DueTiming {
  if (!value) return { label: "मिति छैन", tone: "text-stone-600", surface: "bg-stone-900/[.035]", category: "unscheduled" };
  const startOfToday = new Date(now).setHours(0, 0, 0, 0);
  const dueStart = new Date(value).setHours(0, 0, 0, 0);
  const days = Math.round((dueStart - startOfToday) / 86_400_000);
  if (days < 0) return { label: `${Math.abs(days)} दिन ढिला`, tone: "text-rose-800", surface: "bg-rose-950/[.055]", category: "overdue" };
  if (days === 0) return { label: "आज बुझाउनुपर्ने", tone: "text-amber-800", surface: "bg-amber-950/[.07]", category: "today" };
  if (days <= 2) return { label: `${days} दिन बाँकी`, tone: "text-amber-800", surface: "bg-amber-900/[.045]", category: "soon" };
  return { label: `${days} दिन बाँकी`, tone: "text-stone-700", surface: "bg-white/45", category: "scheduled" };
}
