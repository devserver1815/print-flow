export type ReportOrder = {
  id?: number;
  orderNumber?: string;
  projectTitle?: string;
  clientName?: string;
  machineName?: string | null;
  orderTypeName?: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  currentDepartment: string;
  status: "open" | "started" | "completed";
  priority?: "standard" | "rush" | "urgent";
  dueDate?: Date | string | null;
};
export type ReportActivity = {
  activityType: string;
  department?: string | null;
  fromDepartment?: string | null;
  toStatus?: "open" | "started" | "completed" | null;
  createdAt: Date | string;
};

function dateKey(value: Date | string) { return new Date(value).toISOString().slice(0, 10); }
function addDays(value: Date, days: number) { const next = new Date(value); next.setUTCDate(next.getUTCDate() + days); return next; }
function ageInDays(value: Date | string, now: Date) { return Math.max(0, Math.floor((Date.parse(now.toISOString().slice(0, 10)) - Date.parse(dateKey(value))) / 86_400_000)); }

export function buildOrderReport(orders: ReportOrder[], now = new Date(), activities: ReportActivity[] = []) {
  const today = dateKey(now);
  const currentPeriodStart = dateKey(addDays(now, -6));
  const previousPeriodStart = dateKey(addDays(now, -13));
  const previousPeriodEnd = dateKey(addDays(now, -7));
  const isInCurrentPeriod = (value: Date | string) => dateKey(value) >= currentPeriodStart && dateKey(value) <= today;
  const isInPreviousPeriod = (value: Date | string) => dateKey(value) >= previousPeriodStart && dateKey(value) <= previousPeriodEnd;
  const activeOrders = orders.filter(order => order.status !== "completed");
  const newToday = orders.filter(order => dateKey(order.createdAt) === today).length;
  const completedToday = orders.filter(order => order.currentDepartment === "delivery" && order.status === "completed" && dateKey(order.updatedAt) === today).length;
  const active = activeOrders.length;
  const overdue = activeOrders.filter(order => order.dueDate && dateKey(order.dueDate) < today).length;
  const dayWise = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(now);
    day.setDate(day.getDate() - (6 - index));
    const key = dateKey(day);
    return { date: key, newOrders: orders.filter(order => dateKey(order.createdAt) === key).length, completedOrders: orders.filter(order => order.currentDepartment === "delivery" && order.status === "completed" && dateKey(order.updatedAt) === key).length };
  });
  const departmentWorkload = Object.values(activeOrders.reduce<Record<string, { department: string; open: number; started: number; total: number }>>((counts, order) => {
    const current = counts[order.currentDepartment] || { department: order.currentDepartment, open: 0, started: 0, total: 0 };
    if (order.status === "open") current.open += 1;
    if (order.status === "started") current.started += 1;
    current.total += 1;
    counts[order.currentDepartment] = current;
    return counts;
  }, {})).sort((a, b) => b.total - a.total || a.department.localeCompare(b.department));
  const machineWorkload = Object.values(activeOrders.reduce<Record<string, { machine: string; count: number }>>((counts, order) => {
    const machine = order.machineName || "Not selected";
    const current = counts[machine] || { machine, count: 0 };
    current.count += 1;
    counts[machine] = current;
    return counts;
  }, {})).sort((a, b) => b.count - a.count || a.machine.localeCompare(b.machine));
  const priorityBreakdown = (["urgent", "rush", "standard"] as const).map(priority => ({ priority, count: activeOrders.filter(order => (order.priority || "standard") === priority).length }));
  const dueHealth = {
    overdue,
    dueToday: activeOrders.filter(order => order.dueDate && dateKey(order.dueDate) === today).length,
    dueNext3Days: activeOrders.filter(order => order.dueDate && dateKey(order.dueDate) > today && dateKey(order.dueDate) <= dateKey(addDays(now, 3))).length,
    unscheduled: activeOrders.filter(order => !order.dueDate).length,
  };
  const ageBuckets = [
    { label: "0–1 day", count: activeOrders.filter(order => ageInDays(order.createdAt, now) <= 1).length },
    { label: "2–3 days", count: activeOrders.filter(order => { const age = ageInDays(order.createdAt, now); return age >= 2 && age <= 3; }).length },
    { label: "4–6 days", count: activeOrders.filter(order => { const age = ageInDays(order.createdAt, now); return age >= 4 && age <= 6; }).length },
    { label: "7+ days", count: activeOrders.filter(order => ageInDays(order.createdAt, now) >= 7).length },
  ];
  const attentionQueue = activeOrders
    .filter(order => order.dueDate && dateKey(order.dueDate) <= dateKey(addDays(now, 3)))
    .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime())
    .slice(0, 6)
    .map(order => ({ id: order.id, orderNumber: order.orderNumber, projectTitle: order.projectTitle, clientName: order.clientName, machineName: order.machineName || "Not selected", orderTypeName: order.orderTypeName || "Print order", currentDepartment: order.currentDepartment, status: order.status, priority: order.priority || "standard", dueDate: order.dueDate! }));
  const completedDelivery = orders.filter(order => order.currentDepartment === "delivery" && order.status === "completed");
  const delivery = {
    completedAllTime: completedDelivery.length,
    completedLast7Days: dayWise.reduce((total, day) => total + day.completedOrders, 0),
    open: activeOrders.filter(order => order.currentDepartment === "delivery" && order.status === "open").length,
    started: activeOrders.filter(order => order.currentDepartment === "delivery" && order.status === "started").length,
  };
  const periodComparison = {
    current: {
      newOrders: orders.filter(order => isInCurrentPeriod(order.createdAt)).length,
      completedOrders: completedDelivery.filter(order => isInCurrentPeriod(order.updatedAt)).length,
    },
    previous: {
      newOrders: orders.filter(order => isInPreviousPeriod(order.createdAt)).length,
      completedOrders: completedDelivery.filter(order => isInPreviousPeriod(order.updatedAt)).length,
    },
  };
  const throughputMap = new Map<string, { department: string; current: number; previous: number }>();
  for (const activity of activities) {
    const sourceDepartment = activity.activityType === "handoff"
      ? activity.fromDepartment
      : activity.activityType === "status_changed" && activity.department === "delivery" && activity.toStatus === "completed"
        ? "delivery"
        : null;
    if (!sourceDepartment) continue;
    const existing = throughputMap.get(sourceDepartment) || { department: sourceDepartment, current: 0, previous: 0 };
    if (isInCurrentPeriod(activity.createdAt)) existing.current += 1;
    if (isInPreviousPeriod(activity.createdAt)) existing.previous += 1;
    throughputMap.set(sourceDepartment, existing);
  }
  const departmentThroughput = Array.from(throughputMap.values())
    .map(item => ({ ...item, change: item.current - item.previous }))
    .sort((a, b) => b.current - a.current || a.department.localeCompare(b.department));
  return {
    newToday,
    completedToday,
    active,
    overdue,
    dayWise,
    byDepartment: departmentWorkload.map(({ department, total }) => ({ department, count: total })),
    departmentWorkload,
    machineWorkload,
    priorityBreakdown,
    dueHealth,
    ageBuckets,
    attentionQueue,
    delivery,
    newLast7Days: dayWise.reduce((total, day) => total + day.newOrders, 0),
    periodComparison: {
      ...periodComparison,
      delta: {
        newOrders: periodComparison.current.newOrders - periodComparison.previous.newOrders,
        completedOrders: periodComparison.current.completedOrders - periodComparison.previous.completedOrders,
      },
    },
    departmentThroughput,
  };
}
