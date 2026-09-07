import { describe, expect, it } from "vitest";
import { buildPrintableJobOrder } from "../shared/jobOrderPrint";
import { buildNepaliPrintForm } from "../shared/jobOrderPrint";

describe("printable job-order output", () => {
  it("includes A4 output metadata and the opaque public QR tracking link", () => {
    expect(buildPrintableJobOrder({ orderNumber: "PF-20260826-AB12CD", trackingCode: "TRK-1234567890ABCDEF1234", projectTitle: "Annual Report", clientName: "Top Nepal", quantity: 500, measurementUnit: "books" }, "https://printflow.example/")).toEqual({
      orderNumber: "PF-20260826-AB12CD",
      projectTitle: "Annual Report",
      clientName: "Top Nepal",
      quantityLabel: "500 books",
      trackingCode: "TRK-1234567890ABCDEF1234",
      trackingUrl: "https://printflow.example/track/TRK-1234567890ABCDEF1234",
      pageFormat: "A4 portrait",
      filename: "PF-20260826-AB12CD-job-order.pdf",
    });
  });
});

describe("Nepali printable job-order fields", () => {
  it("maps recorded production and tracking-safe order data into the Nepali print form", () => {
    const form = buildNepaliPrintForm({ orderNumber: "PF-20260826-AB12CD", trackingCode: "TRK-1234567890ABCDEF1234", projectTitle: "Annual Report", clientName: "Top Nepal", clientPhone: "9800000000", quantity: 500, measurementUnit: "books", orderDate: "2026-08-25", createdAt: "2026-08-26", dueDate: "2026-08-30", machineName: "Heidelberg SM 74", preparedSize: "A4", designDetails: "Annual report layout", specialInstructions: "Match the approved proof", printMaterial: "Art paper", finishing: "Perfect binding", productionItems: [{ description: "Text pages", pageCount: 20, paperQuality: "Matte art", fullSheetSize: "25 × 36 in", gsm: 130, paperQuantity: 10000, cutSize: "A4", impressions: 10000, plateCount: 4, color: "4/4", machineName: "Heidelberg SM 74", remarks: "Proof approved" }] });
    expect(form).toMatchObject({ clientAndContact: "Top Nepal · 9800000000", quantity: "500 books", preparedSize: "A4", jobDescription: "Annual report layout", specialInstructions: "Match the approved proof", material: "Art paper", machine: "Heidelberg SM 74", finishing: "Perfect binding" });
    expect(form.orderDate).not.toBe("—");
    expect(form.productionRows[0]).toEqual({ description: "Text pages", pages: "20 पृष्ठ", paper: "Matte art", fullSheet: "25 × 36 in", gsm: "130 GSM", paperQuantity: "10000", cutSize: "A4", impressions: "10000", plates: "4", color: "4/4", machine: "Heidelberg SM 74", remarks: "Proof approved" });
  });
});
