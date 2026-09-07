export type KanbanOrder = { currentDepartment: string; status: "open" | "started" | "completed"; assignedToUserId?: number | null };

export function ordersForDepartment<T extends KanbanOrder>(orders: T[], departmentCode: string) {
  return orders.filter(order => order.currentDepartment === departmentCode);
}

export function needsReassignmentConfirmation(order: KanbanOrder, viewerUserId: number | undefined) {
  return order.status === "started" && Boolean(order.assignedToUserId && order.assignedToUserId !== viewerUserId);
}
