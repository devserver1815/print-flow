export type CustomerSearchRecord = {
  companyName?: string | null;
  contactPerson?: string | null;
  pan?: string | null;
  mobile?: string | null;
};

export type ProductionItem = Record<string, string>;

export const defaultMeasurementUnits = [
  { name: "Pieces", abbreviation: "pcs", sortOrder: 10 },
  { name: "Sheets", abbreviation: "sheets", sortOrder: 20 },
  { name: "Sets", abbreviation: "sets", sortOrder: 30 },
  { name: "Books", abbreviation: "books", sortOrder: 40 },
  { name: "Reams", abbreviation: "reams", sortOrder: 50 },
  { name: "Square Feet", abbreviation: "sq ft", sortOrder: 60 },
] as const;

export function customerSearchTerms(customer: CustomerSearchRecord): string[] {
  return [customer.companyName, customer.contactPerson, customer.pan, customer.mobile]
    .filter((value): value is string => Boolean(value?.trim()))
    .map(value => value.trim().toLowerCase());
}

export function matchesCustomerSearch(customer: CustomerSearchRecord, query: string): boolean {
  const normalizedQuery = query.trim().toLowerCase();
  return !normalizedQuery || customerSearchTerms(customer).some(term => term.includes(normalizedQuery));
}

export function normalizeProductionItems(items: ProductionItem[] | undefined): ProductionItem[] {
  return (items ?? []).filter(item => Object.values(item).some(value => value.trim().length > 0));
}
