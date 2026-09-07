import type { Department, UserRole, WorkflowStatus } from "../drizzle/schema";

export const departmentSequence = ["design", "print", "post_print", "delivery"] as const;

export const departmentLabels: Record<string, string> = {
  design: "Design",
  print: "Print",
  post_print: "Post Print",
  delivery: "Delivery",
};

export const statusLabels: Record<WorkflowStatus, string> = {
  open: "Open",
  started: "Started",
  completed: "Completed",
};

export function departmentLabel(department: Department): string {
  return departmentLabels[department] || department.replace(/[_-]+/g, " ").replace(/\b\w/g, character => character.toUpperCase());
}

export function nextDepartment(department: Department, departmentOrder: readonly string[] = departmentSequence): Department | null {
  const position = departmentOrder.indexOf(department);
  return position === -1 || position === departmentOrder.length - 1
    ? null
    : departmentOrder[position + 1];
}

export function resolveWorkflowTransition(
  department: Department,
  nextStatus: WorkflowStatus,
  departmentOrder: readonly string[] = departmentSequence,
): { department: Department; status: WorkflowStatus; didHandoff: boolean; nextDepartment: Department | null } {
  const followingDepartment = nextStatus === "completed" ? nextDepartment(department, departmentOrder) : null;
  return {
    department: followingDepartment ?? department,
    status: followingDepartment ? "open" : nextStatus,
    didHandoff: Boolean(followingDepartment),
    nextDepartment: followingDepartment,
  };
}

export function canWorkInDepartment(role: UserRole, department: Department): boolean {
  return role === "admin" || role === department;
}

export function isDepartmentRole(role: UserRole): role is Department {
  return role !== "user" && role !== "admin";
}

export function handoffMessage(from: Department, to: Department): string {
  return `Handoff: ${departmentLabel(from)} → ${departmentLabel(to)}.`;
}
