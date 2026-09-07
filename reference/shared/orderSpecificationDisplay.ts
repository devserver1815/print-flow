export type ProductionItemDisplayInput = Partial<Record<"description" | "pageCount" | "paperQuality" | "gsm" | "fullSheetSize" | "cutSize" | "paperQuantity" | "impressions" | "color" | "machineName" | "remarks", string>>;

export type ProductionSpecificationDisplay = {
  description: { primary: string; detail: string };
  paper: { primary: string; detail: string };
  sheet: { primary: string; detail: string };
  quantity: { primary: string; detail: string };
  colour: { primary: string; detail: string };
  machine: { primary: string; detail: string };
};

const orDash = (value?: string) => value || "—";

export function formatProductionSpecification(item: ProductionItemDisplayInput): ProductionSpecificationDisplay {
  return {
    description: { primary: orDash(item.description), detail: item.pageCount ? `${item.pageCount} pages` : "" },
    paper: { primary: orDash(item.paperQuality), detail: item.gsm ? `${item.gsm} GSM` : "" },
    sheet: { primary: orDash(item.fullSheetSize), detail: item.cutSize || "" },
    quantity: { primary: orDash(item.paperQuantity), detail: item.impressions || "" },
    colour: { primary: orDash(item.color), detail: "" },
    machine: { primary: orDash(item.machineName), detail: item.remarks || "" },
  };
}
