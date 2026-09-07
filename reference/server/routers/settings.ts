import { z } from "zod";
import {
  createMeasurementUnit,
  createProductionMachine,
  createCustomOrderType,
  archiveOrderType,
  getOrderTypes,
  createWorkflowDepartment,
  archiveWorkflowDepartment,
  getMeasurementUnits,
  getProductionMachines,
  getWorkflowDepartments,
  updateProductionMachine,
  updateWorkflowDepartment,
  updateWorkflowDepartmentOrder,
} from "../db";
import { adminProcedure, protectedProcedure, router } from "../_core/trpc";
import { departmentIconOptions } from "../../shared/departmentIcons";

const codeSchema = z.string().trim().min(2).max(64).regex(/^[a-z0-9_-]+$/, "Use lowercase letters, numbers, dashes, or underscores only.");

export const settingsRouter = router({
  units: protectedProcedure.query(() => getMeasurementUnits()),
  machines: protectedProcedure.query(() => getProductionMachines()),
  allMachines: adminProcedure.query(() => getProductionMachines(true)),
  departments: protectedProcedure.query(() => getWorkflowDepartments()),
  allDepartments: adminProcedure.query(() => getWorkflowDepartments(true)),
  orderTypes: protectedProcedure.query(() => getOrderTypes()),
  allOrderTypes: adminProcedure.query(() => getOrderTypes(true)),
  createUnit: adminProcedure
    .input(z.object({ name: z.string().trim().min(1).max(100), abbreviation: z.string().trim().min(1).max(24) }))
    .mutation(({ input }) => createMeasurementUnit(input)),
  createMachine: adminProcedure
    .input(z.object({ name: z.string().trim().min(1).max(120) }))
    .mutation(({ input }) => createProductionMachine(input)),
  createOrderType: adminProcedure
    .input(z.object({ code: codeSchema, name: z.string().trim().min(1).max(160), nature: z.string().trim().min(1).max(160), formKey: z.string().trim().min(1).max(80), formSchema: z.object({ formKey: z.string(), showProductionGrid: z.boolean(), fields: z.array(z.object({ key: z.string(), label: z.string(), type: z.enum(["text", "number", "textarea", "select"]), required: z.boolean().optional(), placeholder: z.string().optional(), options: z.array(z.string()).optional() })) }), departmentIds: z.array(z.number().int().positive()).min(1) }))
    .mutation(({ input }) => createCustomOrderType(input)),
  archiveOrderType: adminProcedure.input(z.object({ orderTypeId: z.number().int().positive() })).mutation(({ input }) => archiveOrderType(input.orderTypeId)),
  updateMachine: adminProcedure
    .input(z.object({ machineId: z.number().int().positive(), name: z.string().trim().min(1).max(120), isActive: z.boolean() }))
    .mutation(({ input }) => updateProductionMachine(input)),
  createDepartment: adminProcedure
    .input(z.object({ code: codeSchema, name: z.string().trim().min(1).max(120), iconKey: z.enum(departmentIconOptions).optional(), color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional() }))
    .mutation(({ input }) => createWorkflowDepartment(input)),
  updateDepartment: adminProcedure
    .input(z.object({ departmentId: z.number().int().positive(), code: codeSchema, name: z.string().trim().min(1).max(120), iconKey: z.enum(departmentIconOptions).optional(), color: z.string().regex(/^#[0-9a-fA-F]{6}$/), headUserId: z.number().int().positive().nullable().optional(), isActive: z.boolean() }))
    .mutation(({ input }) => updateWorkflowDepartment(input)),
  archiveDepartment: adminProcedure.input(z.object({ departmentId: z.number().int().positive() })).mutation(({ input }) => archiveWorkflowDepartment(input.departmentId)),
  reorderDepartments: adminProcedure
    .input(z.object({ departmentIds: z.array(z.number().int().positive()).min(1) }))
    .mutation(({ input }) => updateWorkflowDepartmentOrder(input.departmentIds)),
});
