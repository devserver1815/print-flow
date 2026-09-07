import { describe, expect, it } from "vitest";
import { buildWorkflowStageDisplay, orderUrgencyTone } from "../shared/jobOrderViewDisplay";

describe("Job Order View presentation", () => {
  const stages = [{ code: "design", name: "Design" }, { code: "print", name: "Print" }, { code: "delivery", name: "Delivery" }];
  it("marks completed, current, and upcoming production stages consistently", () => {
    expect(buildWorkflowStageDisplay(stages, "print", "started").map(stage => stage.state)).toEqual(["complete", "current", "upcoming"]);
    expect(buildWorkflowStageDisplay(stages, "delivery", "completed").map(stage => stage.state)).toEqual(["complete", "complete", "complete"]);
  });
  it("maps standard, rush, and urgent priorities to stable visual tones", () => {
    expect(orderUrgencyTone("standard")).toContain("stone");
    expect(orderUrgencyTone("rush")).toContain("amber");
    expect(orderUrgencyTone("urgent")).toContain("rose");
  });
});
