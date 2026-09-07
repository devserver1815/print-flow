import { describe, expect, it } from "vitest";
import { formatProductionSpecification } from "../shared/orderSpecificationDisplay";

describe("authenticated Order View production specifications", () => {
  it("maps all visible production-specification columns from an order row", () => {
    expect(formatProductionSpecification({ description: "Cover", pageCount: "4", paperQuality: "Art card", gsm: "300", fullSheetSize: "25 × 36 in", cutSize: "A4", paperQuantity: "1,000 sheets", impressions: "2,000", color: "4/4 CMYK", machineName: "Heidelberg SM 74", remarks: "Matte laminate" })).toEqual({
      description: { primary: "Cover", detail: "4 pages" },
      paper: { primary: "Art card", detail: "300 GSM" },
      sheet: { primary: "25 × 36 in", detail: "A4" },
      quantity: { primary: "1,000 sheets", detail: "2,000" },
      colour: { primary: "4/4 CMYK", detail: "" },
      machine: { primary: "Heidelberg SM 74", detail: "Matte laminate" },
    });
  });
  it("keeps the specification table readable when individual or all values are absent", () => {
    expect(formatProductionSpecification({})).toEqual({
      description: { primary: "—", detail: "" }, paper: { primary: "—", detail: "" }, sheet: { primary: "—", detail: "" }, quantity: { primary: "—", detail: "" }, colour: { primary: "—", detail: "" }, machine: { primary: "—", detail: "" },
    });
  });
});
