export type DashboardOrderInput = {
  id: number;
  currentDepartment: string;
  status: "open" | "started" | "completed";
  dueDate: Date | string | null;
  priority: "standard" | "rush" | "urgent";
};

export function createDashboardSnapshot<T extends DashboardOrderInput>(orders: T[], now = new Date()) {
  const today = new Date(now).setHours(0, 0, 0, 0);
  const active = orders.filter(order => order.status !== "completed");
  const daysUntilDue = (value: Date | string | null) => value ? Math.round((new Date(value).setHours(0, 0, 0, 0) - today) / 86_400_000) : Number.POSITIVE_INFINITY;
  const overdue = active.filter(order => daysUntilDue(order.dueDate) < 0);
  const dueSoon = active.filter(order => { const days = daysUntilDue(order.dueDate); return days >= 0 && days <= 2; });
  const unstarted = active.filter(order => order.status === "open");
  const queues = Object.entries(active.reduce<Record<string, number>>((result, order) => { result[order.currentDepartment] = (result[order.currentDepartment] || 0) + 1; return result; }, {})).map(([department, count]) => ({ department, count })).sort((a, b) => b.count - a.count || a.department.localeCompare(b.department));
  const attention = [...active].sort((a, b) => {
    const urgency = { urgent: 0, rush: 1, standard: 2 };
    return urgency[a.priority] - urgency[b.priority] || daysUntilDue(a.dueDate) - daysUntilDue(b.dueDate);
  }).slice(0, 4);
  return { active: active.length, overdue: overdue.length, dueSoon: dueSoon.length, unstarted: unstarted.length, queues, attention };
}
