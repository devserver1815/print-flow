import { describe, expect, it } from "vitest";
import { filterCustomers } from "../shared/customerSearch";
import { customerOrderFieldsFromSelection, selectCustomerForNewOrder } from "../shared/customerSelection";

describe("New Order customer selection search", () => {
  const customers = [
    { id: 1, companyName: "TOP Nepal", contactPerson: "Sanjeet Acharya", pan: "98776", mobile: "9851112641" },
    { id: 2, companyName: "Everest Print", contactPerson: "Sita Rai", pan: "60123", mobile: "9812345678" },
  ];

  it("finds saved customers by all supported search fields", () => {
    expect(filterCustomers(customers, "top").map(customer => customer.id)).toEqual([1]);
    expect(filterCustomers(customers, "sita").map(customer => customer.id)).toEqual([2]);
    expect(filterCustomers(customers, "601").map(customer => customer.id)).toEqual([2]);
    expect(filterCustomers(customers, "9851").map(customer => customer.id)).toEqual([1]);
  });

  it("retains the full register for an empty customer search", () => {
    expect(filterCustomers(customers, " ")).toHaveLength(2);
  });

  it("populates the New Order customer fields from a selected search match", () => {
    expect(customerOrderFieldsFromSelection({
      id: 2,
      companyName: "Everest Print",
      contactPerson: "Sita Rai",
      pan: "60123",
      mobile: "9812345678",
      email: "sita@everest.test",
      address: "Kathmandu",
    })).toEqual({
      companyName: "Everest Print",
      contactPerson: "Sita Rai",
      pan: "60123",
      mobile: "9812345678",
      email: "sita@everest.test",
      address: "Kathmandu",
    });
  });

  it("produces the complete New Order selection state when a search result is chosen", () => {
    expect(selectCustomerForNewOrder({ id: 2, companyName: "Everest Print", contactPerson: "Sita Rai", pan: "60123", mobile: "9812345678" })).toMatchObject({
      selectedCustomerId: 2,
      customerSearch: "Everest Print",
      isAddingCustomer: false,
      customer: { companyName: "Everest Print", contactPerson: "Sita Rai", pan: "60123", mobile: "9812345678" },
    });
  });
});
