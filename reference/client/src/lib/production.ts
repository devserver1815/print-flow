export const departments = ["design", "print", "post_print", "delivery"] as const;
export type DepartmentKey = (typeof departments)[number];

export const departmentNames: Record<string, string> = {
  design: "Design",
  print: "Print",
  post_print: "Post Print",
  delivery: "Delivery",
};

export const statusNames = {
  open: "Open",
  started: "Started",
  completed: "Completed",
} as const;

export function departmentName(department: string | null | undefined) {
  if (!department) return "Unassigned";
  return departmentNames[department] || department.replace(/[_-]+/g, " ").replace(/\b\w/g, character => character.toUpperCase());
}

export function isDepartment(value: string | undefined): value is DepartmentKey {
  return Boolean(value && departments.includes(value as DepartmentKey));
}

export function formatNepaliDate(value: Date | string | null | undefined, withTime = false) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  try {
    const dateLabel = new NepaliDate(date).format("DD MMMM YYYY", "np");
    return withTime ? `${dateLabel} · ${date.toLocaleTimeString("ne-NP", { hour: "2-digit", minute: "2-digit" })}` : dateLabel;
  } catch {
    return new Intl.DateTimeFormat("ne-NP", { day: "2-digit", month: "short", year: "numeric" }).format(date);
  }
}

export function formatDate(value: Date | string | null | undefined, withTime = false) {
  return formatNepaliDate(value, withTime);
}

export function initials(name: string | null | undefined) {
  return (name || "PF")
    .split(" ")
    .filter(Boolean)
    .map(part => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
import NepaliDate from "nepali-date-converter";
