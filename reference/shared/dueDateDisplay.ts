export function dueDateLabel(value: Date | string | null | undefined, now = new Date()) {
  if (!value) return "मिति छैन";
  const due = new Date(value);
  const today = new Date(now);
  due.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  const days = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (days < 0) return `${Math.abs(days)} दिन ढिला`;
  if (days === 0) return "आज बुझाउनुपर्ने";
  return `${days} दिन बाँकी`;
}
