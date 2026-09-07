import { describe, expect, it } from "vitest";
import { resolveWorkflowTransition } from "./workflow";
import { needsReassignmentConfirmation, ordersForDepartment } from "../shared/kanbanRules";

describe("Kanban handoff and assignment visibility", () => {
  it("shows a completed Design task as an Open task on the Print board", () => {
    const transition = resolveWorkflowTransition("design", "completed", ["design", "print", "post_print", "delivery"]);
    const orders = [{ id: 1, currentDepartment: transition.department, status: transition.status, assignedToUserId: null }];
    expect(ordersForDepartment(orders, "print")).toEqual([{ id: 1, currentDepartment: "print", status: "open", assignedToUserId: null }]);
  });

  it("does not ask for reassignment when a user starts an unassigned Open task", () => {
    expect(needsReassignmentConfirmation({ currentDepartment: "print", status: "open", assignedToUserId: null }, 2)).toBe(false);
  });

  it("asks for reassignment when an already-started task belongs to another user", () => {
    expect(needsReassignmentConfirmation({ currentDepartment: "print", status: "started", assignedToUserId: 8 }, 2)).toBe(true);
  });
});
