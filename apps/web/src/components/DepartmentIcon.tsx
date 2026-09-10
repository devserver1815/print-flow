import React from 'react';
import {
  Palette,
  Printer,
  PackageCheck,
  Truck,
  Scissors,
  FileText,
  Shield,
  Layers3,
  Workflow,
  PenTool,
  Brush,
  Box,
  Warehouse,
  ClipboardList,
  Stamp,
  BadgeCheck,
  CircleDot,
  Building2,
} from 'lucide-react';

const iconMap: Record<string, React.ElementType> = {
  'palette': Palette,
  'printer': Printer,
  'package-check': PackageCheck,
  'truck': Truck,
  'scissors': Scissors,
  'file-text': FileText,
  'shield': Shield,
  'layers-3': Layers3,
  'workflow': Workflow,
  'pen-tool': PenTool,
  'brush': Brush,
  'box': Box,
  'warehouse': Warehouse,
  'clipboard-list': ClipboardList,
  'stamp': Stamp,
  'badge-check': BadgeCheck,
  'circle-dot': CircleDot,
  // Department code fallbacks
  'design': Palette,
  'print': Printer,
  'post_print': Scissors,
  'finishing': Scissors,
  'delivery': Truck,
  'accounting': FileText,
  'admin': Shield,
  'store': Layers3,
};

interface DepartmentIconProps {
  iconKey?: string | null;
  departmentCode?: string | null;
  className?: string;
  size?: number;
}

export const DepartmentIcon: React.FC<DepartmentIconProps> = ({
  iconKey,
  departmentCode,
  className = 'w-4 h-4',
  size,
}) => {
  const normalizedKey = (iconKey || departmentCode || '').toLowerCase().trim();
  const IconComponent = iconMap[normalizedKey] || Building2;

  return <IconComponent className={className} size={size} />;
};
