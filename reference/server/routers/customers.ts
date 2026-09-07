import { z } from "zod";
import { createCustomer, searchCustomers } from "../db";
import { adminProcedure, router } from "../_core/trpc";

const customerInput = z.object({
  companyName: z.string().trim().max(180).optional().or(z.literal("")),
  contactPerson: z.string().trim().min(1).max(160),
  pan: z.string().trim().max(64).optional().or(z.literal("")),
  mobile: z.string().trim().max(80).optional().or(z.literal("")),
  email: z.string().trim().email().max(320).optional().or(z.literal("")),
  address: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const customersRouter = router({
  list: adminProcedure.input(z.object({ query: z.string().trim().max(180).default("") })).query(({ input }) => searchCustomers(input.query)),
  search: adminProcedure.input(z.object({ query: z.string().trim().max(180).default("") })).query(({ input }) => searchCustomers(input.query)),
  create: adminProcedure.input(customerInput).mutation(({ input }) => createCustomer(input)),
});
