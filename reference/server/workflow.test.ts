import { describe, expect, it } from "vitest";
import {
  canWorkInDepartment,
  handoffMessage,
  nextDepartment,
  resolveWorkflowTransition,
} from "./workflow";
import { customerSearchTerms, defaultMeasurementUnits, matchesCustomerSearch, normalizeProductionItems } from "./jobOrder";

describe("print production workflow", () => {
  it("moves a completed Design job to an open Print queue", () => {
    expect(resolveWorkflowTransition("design", "completed")).toEqual({
      department: "print",
      status: "open",
      didHandoff: true,
      nextDepartment: "print",
    });
  });

  it("continues each automated department handoff in sequence", () => {
    expect(nextDepartment("print")).toBe("post_print");
    expect(nextDepartment("post_print")).toBe("delivery");
    expect(nextDepartment("delivery")).toBeNull();
  });

  it("keeps completed delivery work in Delivery as the terminal stage", () => {
    expect(resolveWorkflowTransition("delivery", "completed")).toEqual({
      department: "delivery",
      status: "completed",
      didHandoff: false,
      nextDepartment: null,
    });
  });

  it("allows administrators and the owning department, but no other department, to work a job", () => {
    expect(canWorkInDepartment("admin", "post_print")).toBe(true);
    expect(canWorkInDepartment("post_print", "post_print")).toBe(true);
    expect(canWorkInDepartment("design", "post_print")).toBe(false);
    expect(canWorkInDepartment("user", "post_print")).toBe(false);
  });

  it("creates a readable audit message for the timeline", () => {
    expect(handoffMessage("design", "print")).toBe("Handoff: Design → Print.");
  });

  it("supports a configured workflow sequence beyond the default departments", () => {
    expect(resolveWorkflowTransition("print", "completed", ["prepress", "print", "packing", "delivery"])).toMatchObject({
      department: "packing",
      status: "open",
      didHandoff: true,
    });
  });

  it("matches customers by company, contact person, PAN, or mobile", () => {
    const customer = { companyName: "Everest Press", contactPerson: "Sita Rai", pan: "601234567", mobile: "9812345678" };
    expect(customerSearchTerms(customer)).toContain("everest press");
    expect(matchesCustomerSearch(customer, "sita")).toBe(true);
    expect(matchesCustomerSearch(customer, "60123")).toBe(true);
    expect(matchesCustomerSearch(customer, "9812")).toBe(true);
    expect(matchesCustomerSearch(customer, "unrelated")).toBe(false);
  });

  it("provides reusable default units for job order quantity selection", () => {
    expect(defaultMeasurementUnits.map(unit => unit.abbreviation)).toEqual(expect.arrayContaining(["pcs", "sheets", "sq ft"]));
  });

  it("keeps meaningful paper and print specification rows while dropping empty rows", () => {
    expect(normalizeProductionItems([
      { description: "Cover", gsm: "300", color: "4/4" },
      { description: "", gsm: "", color: "" },
    ])).toEqual([{ description: "Cover", gsm: "300", color: "4/4" }]);
  });
});
