import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

export function DepartmentBoardSurface({ departmentCode, className, children }: { departmentCode: string; className?: string; children: React.ReactNode }) {
  const { data: workflow = [] } = trpc.settings.departments.useQuery();
  const department = workflow.find(item => item.code === departmentCode);
  return <div className={cn("rounded-none border border-stone-900/60 p-4 sm:p-6", className)} style={{ backgroundColor: `${department?.color || "#D9E6F2"}45` }}>{children}</div>;
}
