import { describe, expect, it } from "vitest";
import { builtInOrderFormSchemas, resolveOrderFormSchema } from "../shared/orderTypeForms";

describe("order type form schemas", () => {
  it("keeps the existing print production form as the default grid form", () => {
    expect(builtInOrderFormSchemas.print.formKey).toBe("print");
    expect(builtInOrderFormSchemas.print.showProductionGrid).toBe(true);
    expect(builtInOrderFormSchemas.print.fields).toHaveLength(0);
  });

  it("provides distinct form fields for book, calendar, and stamp work", () => {
    expect(builtInOrderFormSchemas.book.fields.map(field => field.key)).toContain("bookBinding");
    expect(builtInOrderFormSchemas.calendar.fields.map(field => field.key)).toContain("calendarYear");
    expect(builtInOrderFormSchemas.stamp.fields.map(field => field.key)).toContain("stampText");
    expect(builtInOrderFormSchemas.stamp.showProductionGrid).toBe(false);
  });

  it("prefers a stored custom schema and falls back to the built-in key", () => {
    const custom = resolveOrderFormSchema("custom", { formKey: "custom", showProductionGrid: false, fields: [{ key: "stampText", label: "Stamp text", type: "textarea" }] });
    expect(custom.showProductionGrid).toBe(false);
    expect(custom.fields[0].key).toBe("stampText");
    expect(resolveOrderFormSchema("calendar").fields[0].key).toBe("calendarYear");
  });
});
