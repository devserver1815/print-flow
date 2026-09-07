import { describe, expect, it } from "vitest";
import { getDueTiming } from "../shared/dueOrderDisplay";

const now = new Date("2026-08-27T10:00:00Z");
describe("due order display", () => {
  it("classifies overdue, due-today, soon, scheduled, and unscheduled orders for the priority register", () => {
    expect(getDueTiming(new Date("2026-08-26T12:00:00Z"), now).category).toBe("overdue");
    expect(getDueTiming(new Date("2026-08-27T12:00:00Z"), now).category).toBe("today");
    expect(getDueTiming(new Date("2026-08-29T12:00:00Z"), now).category).toBe("soon");
    expect(getDueTiming(new Date("2026-09-02T12:00:00Z"), now).category).toBe("scheduled");
    expect(getDueTiming(null, now).category).toBe("unscheduled");
  });
});
