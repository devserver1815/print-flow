import { cn } from "@/lib/utils";
import { resolveDepartmentIcon, departmentIconOptions, type DepartmentIconKey } from "@shared/departmentIcons";
import {
  BadgeCheck, Box, Brush, CircleDot, ClipboardList, FileOutput, Layers3, PackageCheck, Palette, PenTool, Printer, ScanLine, Scissors, Settings2, Stamp, Truck, Warehouse, Workflow,
} from "lucide-react";

const icons: Record<DepartmentIconKey, React.ComponentType<{ className?: string }>> = {
  "layers-3": Layers3,
  palette: Palette,
  "pen-tool": PenTool,
  brush: Brush,
  "scan-line": ScanLine,
  printer: Printer,
  "file-output": FileOutput,
  stamp: Stamp,
  scissors: Scissors,
  "package-check": PackageCheck,
  box: Box,
  truck: Truck,
  warehouse: Warehouse,
  "clipboard-list": ClipboardList,
  workflow: Workflow,
  "settings-2": Settings2,
  "badge-check": BadgeCheck,
  "circle-dot": CircleDot,
};

export function DepartmentIcon({ iconKey, className }: { iconKey?: string | null; className?: string }) {
  const Icon = icons[resolveDepartmentIcon(iconKey)];
  return <Icon className={cn("h-4 w-4", className)} />;
}

export const iconLabels: Record<DepartmentIconKey, string> = {
  "layers-3": "Layers", palette: "Palette", "pen-tool": "Pen tool", brush: "Brush", "scan-line": "Scan", printer: "Printer", "file-output": "Output", stamp: "Stamp", scissors: "Scissors", "package-check": "Pack", box: "Box", truck: "Truck", warehouse: "Warehouse", "clipboard-list": "Clipboard", workflow: "Workflow", "settings-2": "Settings", "badge-check": "Check", "circle-dot": "Dot",
};

export { departmentIconOptions };
