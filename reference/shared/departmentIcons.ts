export const defaultDepartmentIcon = "layers-3";

export const departmentIconOptions = [
  "layers-3", "palette", "pen-tool", "brush", "scan-line", "printer", "file-output", "stamp", "scissors", "package-check", "box", "truck", "warehouse", "clipboard-list", "workflow", "settings-2", "badge-check", "circle-dot",
] as const;

export type DepartmentIconKey = (typeof departmentIconOptions)[number];

export function resolveDepartmentIcon(iconKey: string | null | undefined): DepartmentIconKey {
  return departmentIconOptions.includes(iconKey as DepartmentIconKey) ? iconKey as DepartmentIconKey : defaultDepartmentIcon;
}
