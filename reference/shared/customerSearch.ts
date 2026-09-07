export type CustomerSearchable = {
  companyName?: string | null;
  contactPerson?: string | null;
  pan?: string | null;
  mobile?: string | null;
};

export function filterCustomers<T extends CustomerSearchable>(customers: T[], query: string): T[] {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return customers;
  return customers.filter(customer => [customer.companyName, customer.contactPerson, customer.pan, customer.mobile]
    .some(value => value?.toLocaleLowerCase().includes(needle)));
}
