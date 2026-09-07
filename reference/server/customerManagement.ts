export type CustomerDraft = {
  companyName?: string;
  contactPerson: string;
  pan?: string;
  mobile?: string;
  email?: string;
  address?: string;
};

export function normalizeCustomerDraft(input: CustomerDraft): CustomerDraft {
  return {
    companyName: input.companyName?.trim() || "",
    contactPerson: input.contactPerson.trim(),
    pan: input.pan?.trim() || "",
    mobile: input.mobile?.trim() || "",
    email: input.email?.trim() || "",
    address: input.address?.trim() || "",
  };
}

export function customerDisplayName(input: Pick<CustomerDraft, "companyName" | "contactPerson">): string {
  return input.companyName?.trim() || input.contactPerson.trim();
}
