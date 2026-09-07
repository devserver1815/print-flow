import { describe, expect, it } from "vitest";
import { createDashboardSnapshot } from "../shared/dashboardDisplay";

describe("dashboard production snapshot", () => {
  it("summarizes active, overdue, near-term, unstarted, queues, and priority attention orders", () => {
    const snapshot = createDashboardSnapshot([
      { id: 1, currentDepartment: "design", status: "open", dueDate: "2026-08-26", priority: "urgent" },
      { id: 2, currentDepartment: "print", status: "started", dueDate: "2026-08-29", priority: "rush" },
      { id: 3, currentDepartment: "design", status: "open", dueDate: "2026-09-02", priority: "standard" },
      { id: 4, currentDepartment: "delivery", status: "completed", dueDate: "2026-08-27", priority: "standard" },
    ], new Date("2026-08-27T10:00:00Z"));
    expect(snapshot).toMatchObject({ active: 3, overdue: 1, dueSoon: 1, unstarted: 2, queues: [{ department: "design", count: 2 }, { department: "print", count: 1 }] });
    expect(snapshot.attention.map(order => order.id)).toEqual([1, 2, 3]);
  });
});
