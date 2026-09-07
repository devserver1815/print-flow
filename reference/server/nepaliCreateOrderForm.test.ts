import { describe, expect, it } from "vitest";
import { nepaliCreateOrderLabels } from "../shared/nepaliCreateOrderForm";

describe("Nepali Create Order form labels", () => {
  it("keeps the supplied production-form hierarchy labels available for the order-entry UI", () => {
    expect(nepaliCreateOrderLabels).toMatchObject({ title: "नयाँ अर्डर फारम", clientAndContact: "अर्डर दिने को नाम र सम्पर्क:", jobDescription: "कामको विवरण:", quantity: "अर्डर संख्या:", unit: "एकाइ:", preparedSize: "तयारी साइज:", specialInstructions: "विशेष निर्देशन:", primarySize: "मुख्य साइज / काट्ने साइज", finalQuantity: "तयारी परिमाण", internalNote: "आन्तरिक नोट" });
  });
});
