import { describe, expect, it } from "vitest";
import { resolveDepartmentIcon } from "../shared/departmentIcons";
import { canArchiveDepartment, canViewProductionBoard, dateForDuePreset, dueDatePresets } from "../shared/workflowEnhancements";

describe("workflow icon, archive, due-date, and visibility controls", () => {
  it("uses the default SVG icon when an icon key is absent or unsupported", () => {
    expect(resolveDepartmentIcon(undefined)).toBe("layers-3");
    expect(resolveDepartmentIcon("not-an-icon")).toBe("layers-3");
    expect(resolveDepartmentIcon("truck")).toBe("truck");
  });

  it("only allows a department to be archived when no active work remains", () => {
    expect(canArchiveDepartment(0)).toBe(true);
    expect(canArchiveDepartment(2)).toBe(false);
  });

  it("calculates all supported due-date presets from the order date", () => {
    expect(dueDatePresets).toEqual([2, 4, 7, 10, 15]);
    expect(dateForDuePreset(7, new Date("2026-08-24T03:00:00Z")).toISOString().slice(0, 10)).toBe("2026-08-31");
  });

  it("keeps production board visibility available to every signed-in user", () => {
    expect(canViewProductionBoard()).toBe(true);
  });
});
