export type PrintableJobOrder = {
  orderNumber: string;
  trackingCode: string;
  projectTitle: string;
  clientName: string;
  quantity: number;
  measurementUnit?: string | null;
  orderTypeName?: string | null;
  orderTypeNature?: string | null;
  workflowTemplateName?: string | null;
};

type NepaliProductionItem = {
  description?: string | null; pageCount?: string | number | null; paperQuality?: string | null; fullSheetSize?: string | null; gsm?: string | number | null; paperQuantity?: string | number | null; cutSize?: string | null; impressions?: string | number | null; color?: string | null; machineName?: string | null; remarks?: string | null; plateCount?: string | number | null; plates?: string | number | null;
};

export type NepaliPrintJobOrder = PrintableJobOrder & {
  clientPhone?: string | null; projectTitle: string; orderDate?: Date | string | null; createdAt?: Date | string | null; dueDate?: Date | string | null; machineName?: string | null; size?: string | null; preparedSize?: string | null; designDetails?: string | null; specialInstructions?: string | null; printMaterial?: string | null; finishing?: string | null; productionItems?: NepaliProductionItem[] | null;
};

export function buildPrintableJobOrder(order: PrintableJobOrder, origin: string) {
  const safeOrigin = origin.replace(/\/$/, "");
  return {
    orderNumber: order.orderNumber,
    projectTitle: order.projectTitle,
    clientName: order.clientName,
    quantityLabel: `${order.quantity.toLocaleString()} ${order.measurementUnit || "units"}`,
    trackingCode: order.trackingCode,
    trackingUrl: `${safeOrigin}/track/${order.trackingCode}`,
    pageFormat: "A4 portrait" as const,
    filename: `${order.orderNumber.replace(/[^A-Za-z0-9_-]+/g, "-")}-job-order.pdf`,
  };
}

const display = (value: unknown) => value === null || value === undefined || value === "" ? "—" : String(value);
const dateDisplay = (value?: Date | string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  try {
    return new NepaliDate(date).format("DD MMMM YYYY", "np");
  } catch {
    return new Intl.DateTimeFormat("ne-NP", { day: "2-digit", month: "short", year: "numeric" }).format(date);
  }
};

export function buildNepaliPrintForm(order: NepaliPrintJobOrder) {
  const productionRows = (order.productionItems || []).map(item => ({
    description: display(item.description), pages: item.pageCount ? `${item.pageCount} पृष्ठ` : "—", paper: display(item.paperQuality), fullSheet: display(item.fullSheetSize), gsm: item.gsm ? `${item.gsm} GSM` : "—", paperQuantity: display(item.paperQuantity), cutSize: display(item.cutSize), impressions: display(item.impressions), plates: display(item.plateCount ?? item.plates), color: display(item.color), machine: display(item.machineName), remarks: display(item.remarks),
  }));
  return {
    clientAndContact: [order.clientName, order.clientPhone].filter(Boolean).join(" · ") || "—",
    orderDate: dateDisplay(order.orderDate || order.createdAt), dueDate: dateDisplay(order.dueDate), quantity: `${order.quantity.toLocaleString()} ${order.measurementUnit || "एकाइ"}`,
    preparedSize: display(order.preparedSize || order.size), jobDescription: display(order.designDetails || order.projectTitle), specialInstructions: display(order.specialInstructions), material: display(order.printMaterial), finishing: display(order.finishing), productionRows,
    machine: display(order.machineName),
    orderType: display(order.orderTypeName),
    orderNature: display(order.orderTypeNature),
    workflow: display(order.workflowTemplateName),
  };
}
import NepaliDate from "nepali-date-converter";
