import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({
  searchCustomers: vi.fn(),
  createCustomer: vi.fn(),
}));

vi.mock("./db", () => ({
  searchCustomers: mocks.searchCustomers,
  createCustomer: mocks.createCustomer,
}));

import { customersRouter } from "./routers/customers";

function adminContext(): TrpcContext {
  return {
    user: {
      id: 9,
      openId: "admin-user",
      name: "Admin",
      email: "admin@example.com",
      loginMethod: "manus",
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("customers.search procedure", () => {
  it("queries the customer register with the supplied search text", async () => {
    const matches = [{ id: 1, companyName: "TOP Nepal", contactPerson: "Sanjeet", pan: "98776", mobile: "9851112641" }];
    mocks.searchCustomers.mockResolvedValue(matches);

    const result = await customersRouter.createCaller(adminContext()).search({ query: "TOP" });

    expect(mocks.searchCustomers).toHaveBeenCalledWith("TOP");
    expect(result).toEqual(matches);
  });
});
