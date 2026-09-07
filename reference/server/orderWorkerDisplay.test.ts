import { describe, expect, it } from "vitest";
import { workerDisplay, workerStatusText } from "../shared/orderWorkerDisplay";

describe("order worker display", () => {
  it("uses the joined worker name and distinguishes pending assignment from completed work", () => {
    expect(workerDisplay({ assignedToName: "  Sita Rai  ", status: "started" })).toBe("Sita Rai");
    expect(workerStatusText({ assignedToName: "Sita Rai", status: "started" })).toBe("Sita Rai ले काम गर्दैछ");
    expect(workerDisplay({ status: "open" })).toBe("Not assigned");
    expect(workerDisplay({ status: "completed" })).toBe("Completed");
  });
});
