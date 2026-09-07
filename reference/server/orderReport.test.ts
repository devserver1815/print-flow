import { describe, expect, it } from "vitest";
import { buildOrderReport } from "../shared/orderReport";

describe("order lifecycle reports", () => {
  it("calculates detailed delivery, deadline, workload, priority, age, and attention metrics", () => {
    const now = new Date("2026-08-24T12:00:00Z");
    const report = buildOrderReport([
      { id: 1, projectTitle: "Overdue design", createdAt: "2026-08-24T08:00:00Z", updatedAt: "2026-08-24T09:00:00Z", currentDepartment: "design", status: "open", priority: "urgent", dueDate: "2026-08-23T12:00:00Z" },
      { id: 2, projectTitle: "Delivered", createdAt: "2026-08-23T08:00:00Z", updatedAt: "2026-08-24T09:00:00Z", currentDepartment: "delivery", status: "completed" },
      { id: 3, projectTitle: "Print today", createdAt: "2026-08-22T08:00:00Z", updatedAt: "2026-08-24T09:00:00Z", currentDepartment: "print", status: "started", priority: "rush", dueDate: "2026-08-24T18:00:00Z" },
      { id: 4, projectTitle: "Post print", createdAt: "2026-08-17T08:00:00Z", updatedAt: "2026-08-24T09:00:00Z", currentDepartment: "post_print", status: "open", dueDate: "2026-08-25T18:00:00Z" },
      { id: 5, projectTitle: "Prior intake", createdAt: "2026-08-15T08:00:00Z", updatedAt: "2026-08-16T09:00:00Z", currentDepartment: "delivery", status: "completed" },
    ], now, [
      { activityType: "handoff", fromDepartment: "design", createdAt: "2026-08-24T09:00:00Z" },
      { activityType: "handoff", fromDepartment: "design", createdAt: "2026-08-18T09:00:00Z" },
      { activityType: "handoff", fromDepartment: "print", createdAt: "2026-08-17T09:00:00Z" },
      { activityType: "status_changed", department: "delivery", toStatus: "completed", createdAt: "2026-08-24T09:00:00Z" },
    ]);
    expect(report).toMatchObject({ newToday: 1, completedToday: 1, active: 3, overdue: 1, newLast7Days: 3 });
    expect(report.dueHealth).toEqual({ overdue: 1, dueToday: 1, dueNext3Days: 1, unscheduled: 0 });
    expect(report.delivery).toEqual({ completedAllTime: 2, completedLast7Days: 1, open: 0, started: 0 });
    expect(report.priorityBreakdown).toEqual([{ priority: "urgent", count: 1 }, { priority: "rush", count: 1 }, { priority: "standard", count: 1 }]);
    expect(report.ageBuckets).toEqual([{ label: "0–1 day", count: 1 }, { label: "2–3 days", count: 1 }, { label: "4–6 days", count: 0 }, { label: "7+ days", count: 1 }]);
    expect(report.departmentWorkload).toHaveLength(3);
    expect(report.attentionQueue.map(order => order.id)).toEqual([1, 3, 4]);
    expect(report.periodComparison).toEqual({ current: { newOrders: 3, completedOrders: 1 }, previous: { newOrders: 2, completedOrders: 1 }, delta: { newOrders: 1, completedOrders: 0 } });
    expect(report.departmentThroughput).toEqual([{ department: "design", current: 2, previous: 0, change: 2 }, { department: "delivery", current: 1, previous: 0, change: 1 }, { department: "print", current: 0, previous: 1, change: -1 }]);
  });
});
