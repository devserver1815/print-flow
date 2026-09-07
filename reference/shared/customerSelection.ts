import type { CustomerSearchable } from "./customerSearch";

export type CustomerOrderFields = {
  companyName: string;
  contactPerson: string;
  pan: string;
  mobile: string;
  email: string;
  address: string;
};

export type SelectableCustomer = CustomerSearchable & { [K in keyof CustomerOrderFields]?: string | null } & { id: number };

export function customerOrderFieldsFromSelection(customer: SelectableCustomer): CustomerOrderFields {
  return {
    companyName: customer.companyName || "",
    contactPerson: customer.contactPerson || "",
    pan: customer.pan || "",
    mobile: customer.mobile || "",
    email: customer.email || "",
    address: customer.address || "",
  };
}

export function selectCustomerForNewOrder(customer: SelectableCustomer) {
  const fields = customerOrderFieldsFromSelection(customer);
  return {
    selectedCustomerId: customer.id,
    customerSearch: fields.companyName || fields.contactPerson,
    customer: fields,
    isAddingCustomer: false,
  };
}
