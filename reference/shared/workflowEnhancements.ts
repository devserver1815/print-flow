export const dueDatePresets = [2, 4, 7, 10, 15] as const;

export function dateForDuePreset(days: number, now = new Date()) {
  const date = new Date(now);
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date;
}

export function canArchiveDepartment(activeOrderCount: number) {
  return activeOrderCount === 0;
}

export function canViewProductionBoard() {
  return true;
}
