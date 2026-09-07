import { describe, expect, it } from "vitest";
import { dueDateLabel } from "../shared/dueDateDisplay";

describe("due date labels", () => {
  const now = new Date("2026-08-24T06:00:00Z");
  it("shows compact remaining-day labels while preserving the exact date for hover use", () => {
    expect(dueDateLabel("2026-08-26T12:00:00Z", now)).toBe("2 दिन बाँकी");
    expect(dueDateLabel("2026-08-24T12:00:00Z", now)).toBe("आज बुझाउनुपर्ने");
    expect(dueDateLabel("2026-08-23T12:00:00Z", now)).toBe("1 दिन ढिला");
  });
});
