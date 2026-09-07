export type OrderFormFieldType = "text" | "number" | "textarea" | "select";

export type OrderFormField = {
  key: string;
  label: string;
  type: OrderFormFieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
};

export type OrderFormSchema = {
  formKey: string;
  showProductionGrid: boolean;
  fields: OrderFormField[];
};

export const defaultPrintFormSchema: OrderFormSchema = {
  formKey: "print",
  showProductionGrid: true,
  fields: [],
};

export const bookFormSchema: OrderFormSchema = {
  formKey: "book",
  showProductionGrid: false,
  fields: [
    { key: "bookBinding", label: "Binding type", type: "select", options: ["Perfect binding", "Saddle stitch", "Case binding", "Spiral binding"] },
    { key: "bookPageCount", label: "Total pages", type: "number", placeholder: "e.g. 120" },
    { key: "bookCoverMaterial", label: "Cover material", type: "text", placeholder: "e.g. 300 GSM art card" },
    { key: "bookInsideMaterial", label: "Inside paper", type: "text", placeholder: "e.g. 80 GSM maplitho" },
    { key: "bookColourMode", label: "Colour mode", type: "select", options: ["Full colour", "Black and white", "Colour cover + B/W inside"] },
  ],
};

export const calendarFormSchema: OrderFormSchema = {
  formKey: "calendar",
  showProductionGrid: false,
  fields: [
    { key: "calendarYear", label: "Calendar year", type: "text", required: true, placeholder: "e.g. 2083 / 2027" },
    { key: "calendarFormat", label: "Calendar format", type: "select", options: ["Wall calendar", "Desk calendar", "Poster calendar", "Pocket calendar"] },
    { key: "calendarPages", label: "Number of pages", type: "number", placeholder: "e.g. 13" },
    { key: "calendarBinding", label: "Binding / hanging", type: "text", placeholder: "e.g. Wire-o with hanger" },
    { key: "calendarFinishing", label: "Finishing", type: "text", placeholder: "e.g. Matte lamination" },
  ],
};

export const stampFormSchema: OrderFormSchema = {
  formKey: "stamp",
  showProductionGrid: false,
  fields: [
    { key: "stampText", label: "Stamp text", type: "textarea", required: true, placeholder: "Exact text to appear on the stamp" },
    { key: "stampType", label: "Stamp type", type: "select", options: ["Self-inking stamp", "Rubber stamp", "Wooden handle stamp", "Date stamp"] },
    { key: "stampSize", label: "Stamp size", type: "text", required: true, placeholder: "e.g. 1 × 2 inch" },
    { key: "stampInkColour", label: "Ink colour", type: "select", options: ["Blue", "Black", "Red", "Green", "Custom"] },
    { key: "stampProofRequired", label: "Proof required", type: "select", options: ["Yes", "No"] },
  ],
};

export const builtInOrderFormSchemas: Record<string, OrderFormSchema> = {
  print: defaultPrintFormSchema,
  book: bookFormSchema,
  calendar: calendarFormSchema,
  stamp: stampFormSchema,
};

export function resolveOrderFormSchema(formKey: string | null | undefined, stored?: unknown): OrderFormSchema {
  if (stored && typeof stored === "object") {
    const candidate = stored as Partial<OrderFormSchema>;
    if (Array.isArray(candidate.fields) && typeof candidate.showProductionGrid === "boolean") {
      return { formKey: typeof candidate.formKey === "string" && candidate.formKey ? candidate.formKey : "custom", showProductionGrid: candidate.showProductionGrid, fields: candidate.fields as OrderFormField[] };
    }
  }
  return builtInOrderFormSchemas[formKey || "print"] || { formKey: "custom", showProductionGrid: true, fields: [] };
}

export function orderTypeLabel(type: { name?: string | null; nature?: string | null } | null | undefined): string {
  if (!type) return "Print order";
  return type.nature && type.nature !== type.name ? `${type.name} · ${type.nature}` : type.name || type.nature || "Print order";
}
