import { describe, expect, it } from "vitest";
import { overviewDepartmentDisplay } from "../shared/overviewDisplay";

describe("Overview department display", () => {
  it("uses the configured department icon and falls back for unknown departments", () => {
    expect(overviewDepartmentDisplay("print", [{ code: "print", iconKey: "printer" }]).iconKey).toBe("printer");
    expect(overviewDepartmentDisplay("unknown", []).iconKey).toBe("layers-3");
  });
});
