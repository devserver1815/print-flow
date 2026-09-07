import { resolveDepartmentIcon } from "./departmentIcons";

export function overviewDepartmentDisplay(code: string, workflow: Array<{ code: string; iconKey?: string | null }>) {
  return { iconKey: resolveDepartmentIcon(workflow.find(item => item.code === code)?.iconKey) };
}
