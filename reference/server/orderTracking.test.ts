import { describe, expect, it } from "vitest";
import { createTrackingCode, toPublicOrderProgress } from "../shared/orderTracking";

describe("public order tracking", () => {
  it("creates a non-sequential opaque tracking code", () => {
    expect(createTrackingCode(() => "12345678-90ab-cdef-1234-567890abcdef")).toBe("TRK-1234567890ABCDEF1234");
  });

  it("returns only client-safe project progress and lifecycle stages", () => {
    const progress = toPublicOrderProgress({ trackingCode: "TRK-1234567890ABCDEF1234", projectTitle: "Annual report", currentDepartment: "print", status: "started", createdAt: "2026-08-26T08:00:00Z", updatedAt: "2026-08-26T09:00:00Z" }, [{ code: "design", name: "Design" }, { code: "print", name: "Print" }, { code: "delivery", name: "Delivery" }]);
    expect(progress).toEqual({ trackingCode: "TRK-1234567890ABCDEF1234", projectTitle: "Annual report", currentDepartment: "print", status: "started", isCompleted: false, createdAt: "2026-08-26T08:00:00Z", updatedAt: "2026-08-26T09:00:00Z", stages: [{ code: "design", name: "Design", state: "completed" }, { code: "print", name: "Print", state: "current" }, { code: "delivery", name: "Delivery", state: "upcoming" }] });
    expect(Object.keys(progress)).not.toContain("clientName");
  });
});
