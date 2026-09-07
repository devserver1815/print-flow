import { TRPCError } from "@trpc/server";
import { z } from "zod";
import type { UserRole } from "../../drizzle/schema";
import {
  addOrderComment,
  addOrderAttachment,
  createOrder,
  createSampleJobOrder,
  getBoardOrders,
  getDashboardOrders,
  getReportActivities,
  getMeasurementUnits,
  getProductionMachines,
  getOrderTypes,
  getWorkflowDepartments,
  getOrderById,
  getOrderDetail,
  getPublicOrderProgress,
  searchCustomers,
  takeOrder,
  updateOrderDetails,
  updateOrderStatus,
} from "../db";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { canWorkInDepartment } from "../workflow";
import { buildOrderReport } from "../../shared/orderReport";

const statusSchema = z.enum(["open", "started", "completed"]);
const productionItemSchema = z.object({
  description: z.string().trim().max(180).optional().default(""),
  pageCount: z.string().trim().max(60).optional().default(""),
  paperQuality: z.string().trim().max(120).optional().default(""),
  fullSheetSize: z.string().trim().max(120).optional().default(""),
  gsm: z.string().trim().max(60).optional().default(""),
  paperQuantity: z.string().trim().max(80).optional().default(""),
  cutSize: z.string().trim().max(120).optional().default(""),
  impressions: z.string().trim().max(80).optional().default(""),
  plateCount: z.string().trim().max(60).optional().default(""),
  color: z.string().trim().max(80).optional().default(""),
  machineName: z.string().trim().max(120).optional().default(""),
  remarks: z.string().trim().max(300).optional().default(""),
});

const editableOrderSchema = z.object({
  customerId: z.number().int().positive().nullable().optional(),
  clientName: z.string().trim().min(1).max(160),
  clientPhone: z.string().trim().max(80).optional(),
  clientEmail: z.string().trim().email().max(320).optional().or(z.literal("")),
  projectTitle: z.string().trim().min(1).max(200),
  designDetails: z.string().trim().max(6000).optional(),
  printMaterial: z.string().trim().max(160).optional(),
  size: z.string().trim().max(120).optional(),
  quantity: z.number().int().positive().max(1000000),
  measurementUnit: z.string().trim().max(100).optional(),
  machineId: z.number().int().positive().nullable().optional(),
  preparedSize: z.string().trim().max(160).optional(),
  specialInstructions: z.string().trim().max(6000).optional(),
  productionItems: z.array(productionItemSchema).max(12).optional(),
  extraProductionDetails: z.record(z.string(), z.string().max(300)).optional(),
  finishing: z.string().trim().max(1000).optional(),
  notes: z.string().trim().max(6000).optional(),
  priority: z.enum(["standard", "rush", "urgent"]).default("standard"),
  orderDate: z.date().nullable().optional(),
  dueDate: z.date().nullable().optional(),
  orderTypeId: z.number().int().positive().nullable().optional(),
});

function requireOrderAccess(order: Awaited<ReturnType<typeof getOrderById>>, role: UserRole) {
  if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "This production order could not be found." });
  if (!canWorkInDepartment(role, order.currentDepartment)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "This order is not in your department queue." });
  }
  return order;
}

export const ordersRouter = router({
  newOrderSetup: protectedProcedure.query(async () => {
    const [units, machines, departments, customers, orderTypes] = await Promise.all([
      getMeasurementUnits(),
      getProductionMachines(),
      getWorkflowDepartments(),
      searchCustomers(""),
      getOrderTypes(),
    ]);
    return { units, machines, departments, customers, orderTypes };
  }),
  list: protectedProcedure.query(async ({ ctx }) => {
    return getDashboardOrders();
  }),
  completedDelivery: protectedProcedure.query(async () => {
    const orders = await getDashboardOrders();
    return orders.filter(order => order.currentDepartment === "delivery" && order.status === "completed");
  }),
  report: adminProcedure.query(async () => {
    const now = new Date();
    const activitySince = new Date(now);
    activitySince.setUTCDate(activitySince.getUTCDate() - 13);
    const [orders, activities] = await Promise.all([getDashboardOrders(), getReportActivities(activitySince)]);
    return buildOrderReport(orders, now, activities);
  }),
  publicProgress: publicProcedure.input(z.object({ trackingCode: z.string().trim().regex(/^TRK-[A-Z0-9]{20}$/) })).query(async ({ input }) => getPublicOrderProgress(input.trackingCode)),

  get: protectedProcedure.input(z.object({ orderId: z.number().int().positive() })).query(async ({ ctx, input }) => {
    const order = await getOrderById(input.orderId);
    if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "This production order could not be found." });
    const detail = await getOrderDetail(order.id);
    if (!detail) throw new TRPCError({ code: "NOT_FOUND", message: "Order details are unavailable." });
    return detail;
  }),

  create: adminProcedure
    .input(editableOrderSchema.extend({ initialDepartment: z.string().trim().max(64).optional() }))
    .mutation(({ ctx, input }) => createOrder(input, ctx.user)),
  update: adminProcedure.input(z.object({ orderId: z.number().int().positive(), data: editableOrderSchema })).mutation(async ({ ctx, input }) => {
    const order = await getOrderById(input.orderId);
    if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "This production order could not be found." });
    return updateOrderDetails(order, input.data, ctx.user);
  }),
  createSample: adminProcedure.mutation(({ ctx }) => createSampleJobOrder(ctx.user)),

  take: protectedProcedure.input(z.object({ orderId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    const order = requireOrderAccess(await getOrderById(input.orderId), ctx.user.role);
    return takeOrder(order, ctx.user);
  }),

  updateStatus: protectedProcedure
    .input(z.object({ orderId: z.number().int().positive(), status: statusSchema }))
    .mutation(async ({ ctx, input }) => updateOrderStatus(requireOrderAccess(await getOrderById(input.orderId), ctx.user.role), input.status, ctx.user)),

  addAttachment: protectedProcedure
    .input(z.object({ orderId: z.number().int().positive(), filename: z.string().trim().min(1).max(220), mimeType: z.string().trim().min(1).max(140), category: z.enum(["proof", "source", "reference"]), contentBase64: z.string().min(1).max(14_000_000) }))
    .mutation(async ({ ctx, input }) => addOrderAttachment(requireOrderAccess(await getOrderById(input.orderId), ctx.user.role), input, ctx.user)),
  comment: protectedProcedure
    .input(z.object({ orderId: z.number().int().positive(), message: z.string().trim().min(1).max(2000) }))
    .mutation(async ({ ctx, input }) => {
      const order = await getOrderById(input.orderId);
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "This production order could not be found." });
      return addOrderComment(order, input.message, ctx.user);
    }),
});
