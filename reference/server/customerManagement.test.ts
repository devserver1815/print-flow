import { describe, expect, it } from "vitest";
import { customerDisplayName, normalizeCustomerDraft } from "./customerManagement";

describe("customer management", () => {
  it("normalizes a standalone customer record before it is saved", () => {
    expect(normalizeCustomerDraft({ companyName: "  Everest Print  ", contactPerson: "  Sita Rai ", pan: " 60123 ", mobile: " 9812345678 " })).toMatchObject({
      companyName: "Everest Print",
      contactPerson: "Sita Rai",
      pan: "60123",
      mobile: "9812345678",
    });
  });

  it("uses a company name when available and falls back to the contact person", () => {
    expect(customerDisplayName({ companyName: "Everest Print", contactPerson: "Sita Rai" })).toBe("Everest Print");
    expect(customerDisplayName({ companyName: "", contactPerson: "Sita Rai" })).toBe("Sita Rai");
  });
});
