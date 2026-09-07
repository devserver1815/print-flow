export const defaultDepartmentColor = "#D9E6F2";

export function normalizeDepartmentColor(color: string | null | undefined): string {
  const normalized = color?.trim();
  return normalized && /^#[0-9a-fA-F]{6}$/.test(normalized) ? normalized.toUpperCase() : defaultDepartmentColor;
}

export function normalizeDepartmentHeadId(headUserId: number | null | undefined): number | null {
  return typeof headUserId === "number" && Number.isInteger(headUserId) && headUserId > 0 ? headUserId : null;
}
