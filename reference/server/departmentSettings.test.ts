import { describe, expect, it } from "vitest";
import { defaultDepartmentColor, normalizeDepartmentColor, normalizeDepartmentHeadId } from "./departmentSettings";

describe("department management settings", () => {
  it("keeps a valid configured color for an individual department", () => {
    expect(normalizeDepartmentColor("#c4e4d8")).toBe("#C4E4D8");
  });

  it("uses the safe default color when a color is absent or invalid", () => {
    expect(normalizeDepartmentColor(undefined)).toBe(defaultDepartmentColor);
    expect(normalizeDepartmentColor("blue")).toBe(defaultDepartmentColor);
  });

  it("allows one valid department head user id and clears missing or invalid values", () => {
    expect(normalizeDepartmentHeadId(18)).toBe(18);
    expect(normalizeDepartmentHeadId(0)).toBeNull();
    expect(normalizeDepartmentHeadId(null)).toBeNull();
  });
});
