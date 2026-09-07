export type OrderWorkerInput = { assignedToName?: string | null; assignedToUserId?: number | null; status?: "open" | "started" | "completed" };

export function workerDisplay(order: OrderWorkerInput) {
  if (order.assignedToName?.trim()) return order.assignedToName.trim();
  return order.status === "completed" ? "Completed" : order.assignedToUserId ? "Assigned team member" : "Not assigned";
}

export function workerStatusText(order: OrderWorkerInput) {
  const worker = workerDisplay(order);
  return worker === "Not assigned" ? "कार्य जिम्मेवारी बाँकी" : worker === "Completed" ? "कार्य सम्पन्न" : `${worker} ले काम गर्दैछ`;
}
