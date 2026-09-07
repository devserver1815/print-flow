import { describe, expect, it, vi } from "vitest";
import { boardColumnClass, boardStatuses } from "../shared/boardLayout";
import { pdfRenderCompatibilityCss } from "../shared/pdfRenderCompatibility";
import { copyTrackingLink, createTrackingShareData, shareTrackingLink } from "../shared/trackingShare";

describe("printable PDF compatibility", () => {
  it("uses browser-compatible RGB overrides rather than OKLCH values during canvas capture", () => {
    expect(pdfRenderCompatibilityCss).toContain("rgb(255, 255, 255)");
    expect(pdfRenderCompatibilityCss.toLowerCase()).not.toContain("oklch");
  });
});

describe("department board layout", () => {
  it("uses two status columns for intermediate workflow boards", () => {
    expect(boardStatuses("design")).toEqual(["open", "started"]);
    expect(boardColumnClass("post_print")).toBe("lg:grid-cols-2");
  });
  it("keeps Delivery focused on open and started work because completed deliveries are archived", () => {
    expect(boardStatuses("delivery")).toEqual(["open", "started"]);
    expect(boardColumnClass("delivery")).toBe("lg:grid-cols-2");
  });
});

describe("client tracking sharing", () => {
  it("creates a clear share message without exposing private job-order fields", () => {
    expect(createTrackingShareData("Coffee Catalogue", "https://printflow.test/track/TRK-123")).toEqual({
      title: "PrintFlow order progress · Coffee Catalogue",
      text: "Track the production progress for Coffee Catalogue.",
      url: "https://printflow.test/track/TRK-123",
    });
  });
  it("uses the native share sheet when available and falls back to a copy-safe progress link", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    await expect(shareTrackingLink({ share }, "Coffee Catalogue", "https://printflow.test/track/TRK-123")).resolves.toBe("shared");
    expect(share).toHaveBeenCalledWith({ title: "PrintFlow order progress · Coffee Catalogue", text: "Track the production progress for Coffee Catalogue.", url: "https://printflow.test/track/TRK-123" });
    const writeText = vi.fn().mockResolvedValue(undefined);
    await expect(shareTrackingLink({ clipboard: { writeText } }, "Coffee Catalogue", "https://printflow.test/track/TRK-123")).resolves.toBe("copied");
    expect(writeText).toHaveBeenCalledWith("https://printflow.test/track/TRK-123");
    await expect(copyTrackingLink({ clipboard: { writeText } }, "https://printflow.test/track/TRK-123")).resolves.toBeUndefined();
  });
});
