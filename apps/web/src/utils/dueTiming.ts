import { toNepaliDigits } from '../locales/i18n';

export type DueCategory = 'overdue' | 'today' | 'soon' | 'scheduled' | 'unscheduled';

export interface DueTiming {
  label: string;
  tone: string;
  surface: string;
  badgeVariant: 'rose' | 'amber' | 'teal' | 'slate';
  category: DueCategory;
  days: number | null;
}

export function getDueTiming(value?: string | Date | null, now = new Date()): DueTiming {
  if (!value) {
    return {
      label: 'मिति तय नभएको',
      tone: 'text-slate-500',
      surface: 'bg-slate-50 border-slate-200',
      badgeVariant: 'slate',
      category: 'unscheduled',
      days: null,
    };
  }

  const startOfToday = new Date(now).setHours(0, 0, 0, 0);
  const dueStart = new Date(value).setHours(0, 0, 0, 0);
  const diffDays = Math.round((dueStart - startOfToday) / 86_400_000);

  if (diffDays < 0) {
    const absDays = Math.abs(diffDays);
    return {
      label: `${toNepaliDigits(absDays)} दिन ढिला`,
      tone: 'text-rose-700 font-semibold',
      surface: 'bg-rose-50 border-rose-200 text-rose-800',
      badgeVariant: 'rose',
      category: 'overdue',
      days: diffDays,
    };
  }

  if (diffDays === 0) {
    return {
      label: 'आज बुझाउनुपर्ने',
      tone: 'text-amber-800 font-semibold',
      surface: 'bg-amber-50 border-amber-200 text-amber-900',
      badgeVariant: 'amber',
      category: 'today',
      days: 0,
    };
  }

  if (diffDays <= 2) {
    return {
      label: `${toNepaliDigits(diffDays)} दिन बाँकी`,
      tone: 'text-amber-700 font-medium',
      surface: 'bg-amber-50/60 border-amber-200/80 text-amber-800',
      badgeVariant: 'amber',
      category: 'soon',
      days: diffDays,
    };
  }

  return {
    label: `${toNepaliDigits(diffDays)} दिन बाँकी`,
    tone: 'text-slate-700',
    surface: 'bg-white border-slate-200 text-slate-800',
    badgeVariant: 'teal',
    category: 'scheduled',
    days: diffDays,
  };
}
