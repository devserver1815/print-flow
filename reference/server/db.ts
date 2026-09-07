import { and, asc, desc, eq, gte, like, ne, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  type Department,
  type InsertUser,
  customers,
  measurementUnits,
  orderActivities,
  orderFiles,
  orders,
  productionMachines,
  orderTypes,
  workflowTemplates,
  workflowTemplateSteps,
  type Order,
  type User,
  type UserRole,
  users,
  workflowDepartments,
  type WorkflowStatus,
} from "../drizzle/schema";
import { ENV } from './_core/env';
import { storagePut } from "./storage";
import { departmentLabel, handoffMessage, resolveWorkflowTransition, statusLabels } from "./workflow";
import { defaultMeasurementUnits, normalizeProductionItems } from "./jobOrder";
import { normalizeDepartmentColor, normalizeDepartmentHeadId } from "./departmentSettings";
import { normalizeCustomerDraft } from "./customerManagement";
import { resolveDepartmentIcon } from "../shared/departmentIcons";
import { createTrackingCode, toPublicOrderProgress } from "../shared/orderTracking";
import { builtInOrderFormSchemas, defaultPrintFormSchema, type OrderFormSchema } from "../shared/orderTypeForms";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export type CreateOrderInput = {
  customerId?: number | null;
  clientName: string;
  clientPhone?: string;
  clientEmail?: string;
  projectTitle: string;
  designDetails?: string;
  printMaterial?: string;
  size?: string;
  quantity: number;
  measurementUnit?: string;
  machineId?: number | null;
  preparedSize?: string;
  specialInstructions?: string;
  productionItems?: Array<Record<string, string>>;
  extraProductionDetails?: Record<string, string>;
  finishing?: string;
  notes?: string;
  priority: "standard" | "rush" | "urgent";
  orderDate?: Date | null;
  dueDate?: Date | null;
  initialDepartment?: string;
  orderTypeId?: number | null;
};

export type EditableOrderInput = Omit<CreateOrderInput, "initialDepartment">;

type WorkflowStepView = { code: string; name: string; sortOrder: number; departmentId: number; iconKey?: string | null; color?: string | null };

export type OrderTypeView = {
  id: number;
  code: string;
  name: string;
  nature: string;
  formKey: string;
  formSchema: OrderFormSchema;
  workflowTemplateId: number;
  isActive: boolean;
  isDefault: boolean;
  workflowTemplate: { id: number; code: string; name: string; description: string | null; steps: WorkflowStepView[] };
};

async function ensureDefaultOrderTypes() {
  const db = await requireDb();
  await ensureDefaultWorkflowDepartments();
  const existing = await db.select({ id: orderTypes.id }).from(orderTypes).limit(1);
  if (existing.length) return;
  const departments = await db.select().from(workflowDepartments).where(eq(workflowDepartments.isActive, true)).orderBy(asc(workflowDepartments.sortOrder), asc(workflowDepartments.name));
  const byCode = new Map(departments.map(department => [department.code, department]));
  const templates = [
    { code: "print-default", name: "Print production", description: "The current Design → Print → Post Print → Delivery flow.", steps: ["design", "print", "post_print", "delivery"] },
    { code: "book-production", name: "Book production", description: "Book work with binding and finishing in the existing post-print stage.", steps: ["design", "print", "post_print", "delivery"] },
    { code: "calendar-production", name: "Calendar production", description: "Calendar work with the standard print and finishing flow.", steps: ["design", "print", "post_print", "delivery"] },
    { code: "stamp-production", name: "Stamp production", description: "Stamp work skips the print press and moves from design to finishing.", steps: ["design", "post_print", "delivery"] },
  ] as const;
  const templateIds = new Map<string, number>();
  for (const template of templates) {
    const result = await db.insert(workflowTemplates).values({ code: template.code, name: template.name, description: template.description, isDefault: template.code === "print-default" });
    const templateId = insertId(result);
    templateIds.set(template.code, templateId);
    await db.insert(workflowTemplateSteps).values(template.steps.map((code, index) => ({ workflowTemplateId: templateId, departmentId: byCode.get(code)?.id ?? departments[0]?.id ?? 0, sortOrder: (index + 1) * 10 })));
  }
  const defaultForms = [
    { code: "print", name: "Print order", nature: "General print production", formKey: "print", template: "print-default", schema: defaultPrintFormSchema, isDefault: true },
    { code: "book", name: "Book", nature: "Book printing", formKey: "book", template: "book-production", schema: builtInOrderFormSchemas.book, isDefault: false },
    { code: "calendar", name: "Calendar", nature: "Calendar printing", formKey: "calendar", template: "calendar-production", schema: builtInOrderFormSchemas.calendar, isDefault: false },
    { code: "stamp", name: "Stamp", nature: "Stamp making", formKey: "stamp", template: "stamp-production", schema: builtInOrderFormSchemas.stamp, isDefault: false },
  ] as const;
  for (const type of defaultForms) {
    await db.insert(orderTypes).values({ code: type.code, name: type.name, nature: type.nature, formKey: type.formKey, formSchema: type.schema, workflowTemplateId: templateIds.get(type.template)!, isDefault: type.isDefault });
  }
}

async function loadOrderTypeRows(includeInactive = false) {
  await ensureDefaultOrderTypes();
  const db = await requireDb();
  const rows = await db
    .select({ type: orderTypes, template: workflowTemplates, step: workflowTemplateSteps, department: workflowDepartments })
    .from(orderTypes)
    .innerJoin(workflowTemplates, eq(orderTypes.workflowTemplateId, workflowTemplates.id))
    .leftJoin(workflowTemplateSteps, eq(workflowTemplates.id, workflowTemplateSteps.workflowTemplateId))
    .leftJoin(workflowDepartments, eq(workflowTemplateSteps.departmentId, workflowDepartments.id))
    .orderBy(asc(orderTypes.name), asc(workflowTemplateSteps.sortOrder));
  const grouped = new Map<number, OrderTypeView>();
  for (const row of rows) {
    if (!includeInactive && !row.type.isActive) continue;
    const current = grouped.get(row.type.id) ?? {
      id: row.type.id,
      code: row.type.code,
      name: row.type.name,
      nature: row.type.nature,
      formKey: row.type.formKey,
      formSchema: row.type.formSchema as OrderFormSchema,
      workflowTemplateId: row.type.workflowTemplateId,
      isActive: row.type.isActive,
      isDefault: row.type.isDefault,
      workflowTemplate: { id: row.template.id, code: row.template.code, name: row.template.name, description: row.template.description, steps: [] },
    };
    if (row.step && row.department) current.workflowTemplate.steps.push({ code: row.department.code, name: row.department.name, sortOrder: row.step.sortOrder, departmentId: row.department.id, iconKey: row.department.iconKey, color: row.department.color });
    grouped.set(row.type.id, current);
  }
  return Array.from(grouped.values()).map(type => ({ ...type, workflowTemplate: { ...type.workflowTemplate, steps: [...type.workflowTemplate.steps].sort((a: WorkflowStepView, b: WorkflowStepView) => a.sortOrder - b.sortOrder) } }));
}

export async function getOrderTypes(includeInactive = false) {
  return loadOrderTypeRows(includeInactive);
}

export async function createCustomOrderType(input: { code: string; name: string; nature: string; formKey: string; formSchema: OrderFormSchema; departmentIds: number[] }) {
  const db = await requireDb();
  await ensureDefaultWorkflowDepartments();
  const departments = await db.select().from(workflowDepartments).where(eq(workflowDepartments.isActive, true));
  const selectedDepartments = input.departmentIds.map(id => departments.find(department => department.id === id)).filter(Boolean);
  if (!selectedDepartments.length) throw new Error("Select at least one active workflow department.");
  const templateResult = await db.insert(workflowTemplates).values({ code: `${input.code}-workflow`, name: `${input.name} workflow`, description: `Workflow for ${input.name}.` });
  const workflowTemplateId = insertId(templateResult);
  await db.insert(workflowTemplateSteps).values(selectedDepartments.map((department, index) => ({ workflowTemplateId, departmentId: department!.id, sortOrder: (index + 1) * 10 })));
  const typeResult = await db.insert(orderTypes).values({ code: input.code, name: input.name, nature: input.nature, formKey: input.formKey, formSchema: input.formSchema, workflowTemplateId });
  return (await getOrderTypes(true)).find(type => type.id === insertId(typeResult));
}

export async function archiveOrderType(orderTypeId: number) {
  const db = await requireDb();
  const type = (await getOrderTypes(true)).find(item => item.id === orderTypeId);
  if (!type) throw new Error("Order type not found.");
  if (type.isDefault) throw new Error("The default print order type cannot be archived.");
  await db.update(orderTypes).set({ isActive: false, archivedAt: new Date() }).where(eq(orderTypes.id, orderTypeId));
  return { id: orderTypeId, isActive: false };
}

async function getOrderTypeById(orderTypeId: number | null | undefined) {
  const types = await loadOrderTypeRows();
  return types.find(type => type.id === orderTypeId) ?? types.find(type => type.isDefault) ?? types[0];
}

type ActivityInput = {
  orderId: number;
  actor?: Pick<User, "id" | "name">;
  department?: Department | null;
  activityType: string;
  message: string;
  fromDepartment?: Department | null;
  toDepartment?: Department | null;
  fromStatus?: WorkflowStatus | null;
  toStatus?: WorkflowStatus | null;
};

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database connection is unavailable.");
  return db;
}

function insertId(result: unknown): number {
  const header = Array.isArray(result) ? result[0] : result;
  const value = (header as { insertId?: number | bigint }).insertId;
  if (value === undefined) throw new Error("Database did not return a record identifier.");
  return Number(value);
}

function createOrderNumber() {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const token = crypto.randomUUID().slice(0, 6).toUpperCase();
  return `PF-${day}-${token}`;
}

async function addActivity(input: ActivityInput) {
  const db = await requireDb();
  await db.insert(orderActivities).values({
    orderId: input.orderId,
    actorUserId: input.actor?.id ?? null,
    actorName: input.actor?.name ?? "System",
    department: input.department ?? null,
    activityType: input.activityType,
    message: input.message,
    fromDepartment: input.fromDepartment ?? null,
    toDepartment: input.toDepartment ?? null,
    fromStatus: input.fromStatus ?? null,
    toStatus: input.toStatus ?? null,
  });
}

export async function createOrder(input: CreateOrderInput, actor: User) {
  const db = await requireDb();
  const orderType = await getOrderTypeById(input.orderTypeId ?? null);
  const flow = orderType?.workflowTemplate.steps ?? (await getWorkflowDepartments()).map(department => ({ code: department.code }));
  const initialDepartment = input.initialDepartment && flow.some(department => department.code === input.initialDepartment)
    ? input.initialDepartment
    : flow[0]?.code || "design";
  const result = await db.insert(orders).values({
    orderNumber: createOrderNumber(),
    trackingCode: createTrackingCode(),
    orderTypeId: orderType?.id ?? null,
    workflowTemplateId: orderType?.workflowTemplateId ?? null,
    customerId: input.customerId ?? null,
    clientName: input.clientName,
    clientPhone: input.clientPhone || null,
    clientEmail: input.clientEmail || null,
    projectTitle: input.projectTitle,
    designDetails: input.designDetails || null,
    printMaterial: input.printMaterial || null,
    size: input.size || null,
    quantity: input.quantity,
    measurementUnit: input.measurementUnit || null,
    machineId: input.machineId ?? null,
    preparedSize: input.preparedSize || null,
    specialInstructions: input.specialInstructions || null,
    productionItems: normalizeProductionItems(input.productionItems),
    extraProductionDetails: input.extraProductionDetails || {},
    finishing: input.finishing || null,
    notes: input.notes || null,
    priority: input.priority,
    orderDate: input.orderDate ?? new Date(),
    dueDate: input.dueDate ?? null,
    currentDepartment: initialDepartment,
    status: "open",
    createdByUserId: actor.id,
  });
  const orderId = insertId(result);
  await addActivity({
    orderId,
    actor,
    department: initialDepartment,
    activityType: "order_created",
    message: `Order created and opened in ${departmentLabel(initialDepartment)}.`,
    toDepartment: initialDepartment,
    toStatus: "open",
  });
  return getOrderById(orderId);
}

export async function updateOrderDetails(order: Order, input: EditableOrderInput, actor: User) {
  const db = await requireDb();
  const selectedType = input.orderTypeId === undefined ? await getOrderTypeById(order.orderTypeId) : await getOrderTypeById(input.orderTypeId);
  const typeChanged = input.orderTypeId !== undefined && (input.orderTypeId ?? null) !== (order.orderTypeId ?? null);
  const nextFlow = selectedType?.workflowTemplate.steps ?? (await getWorkflowDepartments()).map(department => ({ code: department.code }));
  const nextDepartment = typeChanged && nextFlow.length && !nextFlow.some(step => step.code === order.currentDepartment) ? nextFlow[0].code : order.currentDepartment;
  await db.update(orders).set({
    orderTypeId: input.orderTypeId === undefined ? order.orderTypeId : selectedType?.id ?? null,
    workflowTemplateId: input.orderTypeId === undefined ? order.workflowTemplateId : selectedType?.workflowTemplateId ?? null,
    currentDepartment: nextDepartment,
    status: typeChanged && nextDepartment !== order.currentDepartment ? "open" : order.status,
    assignedToUserId: typeChanged && nextDepartment !== order.currentDepartment ? null : order.assignedToUserId,
    customerId: input.customerId ?? null,
    clientName: input.clientName,
    clientPhone: input.clientPhone || null,
    clientEmail: input.clientEmail || null,
    projectTitle: input.projectTitle,
    designDetails: input.designDetails || null,
    printMaterial: input.printMaterial || null,
    size: input.size || null,
    quantity: input.quantity,
    measurementUnit: input.measurementUnit || null,
    machineId: input.machineId ?? null,
    preparedSize: input.preparedSize || null,
    specialInstructions: input.specialInstructions || null,
    productionItems: normalizeProductionItems(input.productionItems),
    extraProductionDetails: input.extraProductionDetails || {},
    finishing: input.finishing || null,
    notes: input.notes || null,
    priority: input.priority,
    orderDate: input.orderDate ?? order.orderDate,
    dueDate: input.dueDate ?? null,
  }).where(eq(orders.id, order.id));
  await addActivity({ orderId: order.id, actor, department: order.currentDepartment, activityType: "order_edited", message: "Job-order details updated." });
  return getOrderById(order.id);
}

export async function createSampleJobOrder(actor: User) {
  const db = await requireDb();
  const sampleTitle = "Sample: Himalayan Coffee Product Catalogue";
  const existing = await db.select().from(orders).where(eq(orders.projectTitle, sampleTitle)).limit(1);
  if (existing[0]) return existing[0];
  const sampleMobile = "9800000000";
  const customer = await db.select().from(customers).where(eq(customers.mobile, sampleMobile)).limit(1);
  let customerId = customer[0]?.id;
  if (!customerId) {
    const result = await db.insert(customers).values({ companyName: "Sample Client — Himalayan Coffee", contactPerson: "Sample Production Contact", pan: "SAMPLE-001", mobile: sampleMobile, email: "sample@printflow.test", address: "Kathmandu, Nepal" });
    customerId = insertId(result);
  }
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + 7);
  return createOrder({
    customerId,
    clientName: "Sample Client — Himalayan Coffee",
    clientPhone: sampleMobile,
    clientEmail: "sample@printflow.test",
    projectTitle: sampleTitle,
    designDetails: "Prepare a bilingual coffee catalogue with supplied product photography, origin story, roasting notes, and pricing placeholders. Use the approved earthy colour palette and include a final proof before printing.",
    printMaterial: "Premium matte art paper",
    size: "A4 portrait, 210 × 297 mm",
    quantity: 1_000,
    measurementUnit: "copies",
    preparedSize: "A4 finished · 3 mm bleed",
    specialInstructions: "Produce a colour proof before press. Keep crop marks outside the bleed. Bundle 25 copies per shrink pack and deliver in labelled cartons.",
    productionItems: [
      { description: "Front & back cover", pageCount: "4", paperQuality: "Art card", fullSheetSize: "25 × 36 in", gsm: "300", paperQuantity: "1,000 sheets", cutSize: "A4", impressions: "2,000", color: "4/4 CMYK", plateCount: "4", remarks: "Matte lamination, spine score" },
      { description: "Text pages", pageCount: "20", paperQuality: "Matte art paper", fullSheetSize: "25 × 36 in", gsm: "130", paperQuantity: "10,000 sheets", cutSize: "A4", impressions: "10,000", color: "4/4 CMYK", plateCount: "4", remarks: "Perfect bind; collate by section" },
      { description: "Product insert", pageCount: "2", paperQuality: "Uncoated natural", fullSheetSize: "20 × 30 in", gsm: "100", paperQuantity: "2,000 sheets", cutSize: "A4", impressions: "2,000", color: "2/2", plateCount: "2", remarks: "Loose insert after page 12" },
    ],
    extraProductionDetails: { foldingForms: "5", totalFolderImpression: "12,000", numberingFrom: "Not required", numberingTo: "Not required", lamination: "Matte cover lamination", packingBinding: "Perfect bind · 25 copies / pack", finalQuantity: "1,000 catalogues" },
    finishing: "Perfect binding, matte lamination on cover, shrink pack in lots of 25.",
    notes: "Sample job order for demonstrating the complete PrintFlow workflow, A4 printable document, and customer QR tracking journey.",
    priority: "rush",
    dueDate,
  }, actor);
}

export async function getOrderById(orderId: number) {
  const db = await requireDb();
  const result = await db.select().from(orders).leftJoin(users, eq(orders.assignedToUserId, users.id)).leftJoin(productionMachines, eq(orders.machineId, productionMachines.id)).where(eq(orders.id, orderId)).limit(1);
  const row = result[0];
  if (!row) return undefined;
  const type = await getOrderTypeById(row.orders.orderTypeId);
  return { ...row.orders, assignedToName: row.users?.name ?? null, machineName: row.productionMachines?.name ?? null, orderTypeName: type?.name ?? "Print order", orderTypeNature: type?.nature ?? "General print production", orderTypeCode: type?.code ?? "print", orderTypeFormKey: type?.formKey ?? "print", workflowTemplateName: type?.workflowTemplate.name ?? "Print production", workflowSteps: type?.workflowTemplate.steps ?? [] };
}

export async function getDashboardOrders() {
  const db = await requireDb();
  const result = await db.select().from(orders).leftJoin(users, eq(orders.assignedToUserId, users.id)).leftJoin(productionMachines, eq(orders.machineId, productionMachines.id)).orderBy(desc(orders.updatedAt));
  const types = await getOrderTypes();
  const defaultType = types.find(type => type.isDefault) ?? types[0];
  return result.map(row => { const type = types.find(candidate => candidate.id === row.orders.orderTypeId) ?? defaultType; return { ...row.orders, assignedToName: row.users?.name ?? null, machineName: row.productionMachines?.name ?? null, orderTypeName: type?.name ?? "Print order", orderTypeNature: type?.nature ?? "General print production", orderTypeCode: type?.code ?? "print", orderTypeFormKey: type?.formKey ?? "print", workflowTemplateName: type?.workflowTemplate.name ?? "Print production", workflowSteps: type?.workflowTemplate.steps ?? [] }; });
}

export async function getReportActivities(since: Date) {
  const db = await requireDb();
  return db.select().from(orderActivities).where(gte(orderActivities.createdAt, since)).orderBy(desc(orderActivities.createdAt));
}

export async function getBoardOrders(department: Department) {
  const db = await requireDb();
  const [result, types] = await Promise.all([
    db.select().from(orders).where(eq(orders.currentDepartment, department)).orderBy(asc(orders.status), asc(orders.dueDate), desc(orders.updatedAt)),
    getOrderTypes(),
  ]);
  const defaultType = types.find(type => type.isDefault) ?? types[0];
  return result.map(order => {
    const type = types.find(candidate => candidate.id === order.orderTypeId) ?? defaultType;
    return { ...order, orderTypeName: type?.name ?? "Print order", orderTypeNature: type?.nature ?? "General print production", orderTypeCode: type?.code ?? "print", orderTypeFormKey: type?.formKey ?? "print", workflowTemplateName: type?.workflowTemplate.name ?? "Print production", workflowSteps: type?.workflowTemplate.steps ?? [] };
  });
}

export async function getOrderDetail(orderId: number) {
  const db = await requireDb();
  const order = await getOrderById(orderId);
  if (!order) return null;
  const [activities, files, customer] = await Promise.all([
    db.select().from(orderActivities).where(eq(orderActivities.orderId, orderId)).orderBy(desc(orderActivities.createdAt)),
    db.select().from(orderFiles).where(eq(orderFiles.orderId, orderId)).orderBy(desc(orderFiles.createdAt)),
    order.customerId ? db.select().from(customers).where(eq(customers.id, order.customerId)).limit(1) : Promise.resolve([]),
  ]);
  return { order, activities, files, customer: customer[0] ?? null };
}

export async function getPublicOrderProgress(trackingCode: string) {
  const db = await requireDb();
  const result = await db
    .select({
      trackingCode: orders.trackingCode,
      orderTypeId: orders.orderTypeId,
      projectTitle: orders.projectTitle,
      currentDepartment: orders.currentDepartment,
      status: orders.status,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
    })
    .from(orders)
    .where(eq(orders.trackingCode, trackingCode))
    .limit(1);
  const order = result[0];
  if (!order) return null;
  const orderType = await getOrderTypeById(order.orderTypeId);
  const stages = orderType?.workflowTemplate.steps ?? (await getWorkflowDepartments()).map(stage => ({ code: stage.code, name: stage.name }));
  return toPublicOrderProgress(order, stages.map(stage => ({ code: stage.code, name: stage.name })));
}

export async function addOrderComment(order: Order, message: string, actor: User) {
  await addActivity({ orderId: order.id, actor, department: order.currentDepartment, activityType: "comment", message });
  return { success: true } as const;
}

export async function takeOrder(order: Order, actor: User) {
  const db = await requireDb();
  if (order.status === "completed") throw new Error("A completed job cannot be assigned.");
  const nextStatus: WorkflowStatus = order.status === "open" ? "started" : order.status;
  await db
    .update(orders)
    .set({ assignedToUserId: actor.id, status: nextStatus })
    .where(eq(orders.id, order.id));
  await addActivity({
    orderId: order.id,
    actor,
    department: order.currentDepartment,
    activityType: "assignment",
    message: `${actor.name || "A team member"} took ownership in ${departmentLabel(order.currentDepartment)}.`,
  });
  if (nextStatus !== order.status) {
    await addActivity({
      orderId: order.id,
      actor,
      department: order.currentDepartment,
      activityType: "status_changed",
      message: `${departmentLabel(order.currentDepartment)} marked ${statusLabels[nextStatus]}.`,
      fromStatus: order.status,
      toStatus: nextStatus,
    });
  }
  return getOrderById(order.id);
}

export async function updateOrderStatus(order: Order, status: WorkflowStatus, actor: User) {
  const db = await requireDb();
  if (order.status === "completed" && status !== "completed") {
    throw new Error("Completed work cannot be reopened from this queue.");
  }

  const orderType = await getOrderTypeById(order.orderTypeId);
  const flow = orderType?.workflowTemplate.steps ?? (await getWorkflowDepartments()).map(department => ({ code: department.code }));
  const transition = resolveWorkflowTransition(order.currentDepartment, status, flow.map(department => department.code));
  const updateValues: Partial<typeof orders.$inferInsert> = {
    status: transition.status,
    currentDepartment: transition.department,
  };
  if (transition.didHandoff) updateValues.assignedToUserId = null;
  if (status === "started" && !order.assignedToUserId) updateValues.assignedToUserId = actor.id;

  await db.update(orders).set(updateValues).where(eq(orders.id, order.id));
  if (order.status !== status) {
    await addActivity({
      orderId: order.id,
      actor,
      department: order.currentDepartment,
      activityType: "status_changed",
      message: `${departmentLabel(order.currentDepartment)} marked ${statusLabels[status]}.`,
      fromStatus: order.status,
      toStatus: status,
    });
  }
  if (transition.nextDepartment) {
    await addActivity({
      orderId: order.id,
      actor,
      department: transition.nextDepartment,
      activityType: "handoff",
      message: handoffMessage(order.currentDepartment, transition.nextDepartment),
      fromDepartment: order.currentDepartment,
      toDepartment: transition.nextDepartment,
      fromStatus: "completed",
      toStatus: "open",
    });
  }
  return getOrderById(order.id);
}

export async function addOrderAttachment(
  order: Order,
  input: { filename: string; mimeType: string; category: "proof" | "source" | "reference"; contentBase64: string },
  actor: User,
) {
  const content = Buffer.from(input.contentBase64, "base64");
  if (content.byteLength > 10 * 1024 * 1024) throw new Error("Files must be 10 MB or smaller.");
  const safeFilename = input.filename.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "production-file";
  const { key, url } = await storagePut(`orders/${order.id}/${safeFilename}`, content, input.mimeType);
  const db = await requireDb();
  const result = await db.insert(orderFiles).values({
    orderId: order.id,
    fileName: input.filename,
    fileKey: key,
    fileUrl: url,
    mimeType: input.mimeType,
    fileSize: content.byteLength,
    category: input.category,
    uploadedByUserId: actor.id,
  });
  const attachmentId = insertId(result);
  await addActivity({
    orderId: order.id,
    actor,
    department: order.currentDepartment,
    activityType: "file_added",
    message: `${input.category === "proof" ? "Proof" : input.category === "source" ? "Source file" : "Reference"} added: ${input.filename}.`,
  });
  const files = await db.select().from(orderFiles).where(eq(orderFiles.id, attachmentId)).limit(1);
  return files[0];
}

export async function getTeamMembers() {
  const db = await requireDb();
  return db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role, lastSignedIn: users.lastSignedIn })
    .from(users)
    .orderBy(asc(users.name));
}

export async function updateTeamMemberRole(userId: number, role: UserRole) {
  const db = await requireDb();
  await db.update(users).set({ role }).where(eq(users.id, userId));
  return { success: true };
}

export async function searchCustomers(query: string) {
  const db = await requireDb();
  const cleanQuery = query.trim();
  if (!cleanQuery) return db.select().from(customers).orderBy(asc(customers.companyName), asc(customers.contactPerson)).limit(1000);
  const pattern = `%${cleanQuery}%`;
  return db
    .select()
    .from(customers)
    .where(or(like(customers.companyName, pattern), like(customers.contactPerson, pattern), like(customers.pan, pattern), like(customers.mobile, pattern)))
    .orderBy(asc(customers.companyName), asc(customers.contactPerson))
    .limit(30);
}

export async function createCustomer(input: {
  companyName?: string;
  contactPerson: string;
  pan?: string;
  mobile?: string;
  email?: string;
  address?: string;
}) {
  const db = await requireDb();
  const normalizedCustomer = normalizeCustomerDraft(input);
  const result = await db.insert(customers).values({
    companyName: normalizedCustomer.companyName || null,
    contactPerson: normalizedCustomer.contactPerson,
    pan: normalizedCustomer.pan || null,
    mobile: normalizedCustomer.mobile || null,
    email: normalizedCustomer.email || null,
    address: normalizedCustomer.address || null,
  });
  const id = insertId(result);
  const savedCustomer = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
  return savedCustomer[0];
}

async function ensureDefaultUnits() {
  const db = await requireDb();
  const current = await db.select({ id: measurementUnits.id }).from(measurementUnits).limit(1);
  if (!current.length) await db.insert(measurementUnits).values([...defaultMeasurementUnits]);
}

export async function getMeasurementUnits() {
  await ensureDefaultUnits();
  const db = await requireDb();
  return db.select().from(measurementUnits).where(eq(measurementUnits.isActive, true)).orderBy(asc(measurementUnits.sortOrder), asc(measurementUnits.name));
}

export async function createMeasurementUnit(input: { name: string; abbreviation: string }) {
  const db = await requireDb();
  const result = await db.insert(measurementUnits).values({ name: input.name, abbreviation: input.abbreviation, sortOrder: 999 });
  const id = insertId(result);
  const unit = await db.select().from(measurementUnits).where(eq(measurementUnits.id, id)).limit(1);
  return unit[0];
}

export async function getProductionMachines(includeInactive = false) {
  const db = await requireDb();
  const results = await db.select().from(productionMachines).orderBy(asc(productionMachines.name));
  return includeInactive ? results : results.filter(machine => machine.isActive);
}

export async function createProductionMachine(input: { name: string }) {
  const db = await requireDb();
  const result = await db.insert(productionMachines).values({ name: input.name });
  const id = insertId(result);
  const machine = await db.select().from(productionMachines).where(eq(productionMachines.id, id)).limit(1);
  return machine[0];
}

export async function updateProductionMachine(input: { machineId: number; name: string; isActive: boolean }) {
  const db = await requireDb();
  await db.update(productionMachines).set({ name: input.name, isActive: input.isActive }).where(eq(productionMachines.id, input.machineId));
  const machine = await db.select().from(productionMachines).where(eq(productionMachines.id, input.machineId)).limit(1);
  if (!machine[0]) throw new Error("Production machine could not be found.");
  return machine[0];
}

const defaultWorkflowDepartments = [
  { code: "design", name: "Design", iconKey: "palette", sortOrder: 10 },
  { code: "print", name: "Print", iconKey: "printer", sortOrder: 20 },
  { code: "post_print", name: "Post Print", iconKey: "package-check", sortOrder: 30 },
  { code: "delivery", name: "Delivery", iconKey: "truck", sortOrder: 40 },
];

async function ensureDefaultWorkflowDepartments() {
  const db = await requireDb();
  const current = await db.select({ id: workflowDepartments.id }).from(workflowDepartments).limit(1);
  if (!current.length) await db.insert(workflowDepartments).values(defaultWorkflowDepartments);
}

export async function getWorkflowDepartments(includeInactive = false) {
  await ensureDefaultWorkflowDepartments();
  const db = await requireDb();
  const results = await db
    .select({
      id: workflowDepartments.id,
      code: workflowDepartments.code,
      name: workflowDepartments.name,
      iconKey: workflowDepartments.iconKey,
      color: workflowDepartments.color,
      headUserId: workflowDepartments.headUserId,
      headName: users.name,
      headEmail: users.email,
      sortOrder: workflowDepartments.sortOrder,
      isActive: workflowDepartments.isActive,
      archivedAt: workflowDepartments.archivedAt,
    })
    .from(workflowDepartments)
    .leftJoin(users, eq(workflowDepartments.headUserId, users.id))
    .orderBy(asc(workflowDepartments.sortOrder), asc(workflowDepartments.name));
  return includeInactive ? results : results.filter(department => department.isActive);
}

export async function createWorkflowDepartment(input: { code: string; name: string; iconKey?: string; color?: string }) {
  const db = await requireDb();
  const result = await db.insert(workflowDepartments).values({ code: input.code, name: input.name, iconKey: resolveDepartmentIcon(input.iconKey), color: normalizeDepartmentColor(input.color), sortOrder: 999 });
  const id = insertId(result);
  return getWorkflowDepartmentById(id);
}

async function getWorkflowDepartmentById(departmentId: number) {
  const db = await requireDb();
  const result = await db
    .select({
      id: workflowDepartments.id,
      code: workflowDepartments.code,
      name: workflowDepartments.name,
      iconKey: workflowDepartments.iconKey,
      color: workflowDepartments.color,
      headUserId: workflowDepartments.headUserId,
      headName: users.name,
      headEmail: users.email,
      sortOrder: workflowDepartments.sortOrder,
      isActive: workflowDepartments.isActive,
      archivedAt: workflowDepartments.archivedAt,
    })
    .from(workflowDepartments)
    .leftJoin(users, eq(workflowDepartments.headUserId, users.id))
    .where(eq(workflowDepartments.id, departmentId))
    .limit(1);
  return result[0];
}

export async function updateWorkflowDepartment(input: { departmentId: number; code: string; name: string; iconKey?: string; color: string; headUserId?: number | null; isActive: boolean }) {
  const db = await requireDb();
  const current = await db.select({ code: workflowDepartments.code }).from(workflowDepartments).where(eq(workflowDepartments.id, input.departmentId)).limit(1);
  if (!current[0]) throw new Error("Department could not be found.");
  const previousCode = current[0].code;
  if (previousCode !== input.code) {
    await Promise.all([
      db.update(orders).set({ currentDepartment: input.code }).where(eq(orders.currentDepartment, previousCode)),
      db.update(users).set({ role: input.code }).where(eq(users.role, previousCode)),
      db.update(orderActivities).set({ department: input.code }).where(eq(orderActivities.department, previousCode)),
      db.update(orderActivities).set({ fromDepartment: input.code }).where(eq(orderActivities.fromDepartment, previousCode)),
      db.update(orderActivities).set({ toDepartment: input.code }).where(eq(orderActivities.toDepartment, previousCode)),
    ]);
  }
  await db
    .update(workflowDepartments)
    .set({ code: input.code, name: input.name, iconKey: resolveDepartmentIcon(input.iconKey), color: normalizeDepartmentColor(input.color), headUserId: normalizeDepartmentHeadId(input.headUserId), isActive: input.isActive, archivedAt: input.isActive ? null : new Date() })
    .where(eq(workflowDepartments.id, input.departmentId));
  return getWorkflowDepartmentById(input.departmentId);
}

export async function archiveWorkflowDepartment(departmentId: number) {
  const db = await requireDb();
  const department = await db.select({ code: workflowDepartments.code }).from(workflowDepartments).where(eq(workflowDepartments.id, departmentId)).limit(1);
  if (!department[0]) throw new Error("Department could not be found.");
  const activeOrders = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.currentDepartment, department[0].code), ne(orders.status, "completed")))
    .limit(1);
  if (activeOrders.length) throw new Error("Move or complete active jobs before archiving this department.");
  await db.update(workflowDepartments).set({ isActive: false, archivedAt: new Date() }).where(eq(workflowDepartments.id, departmentId));
  return getWorkflowDepartmentById(departmentId);
}

export async function updateWorkflowDepartmentOrder(departmentIds: number[]) {
  const db = await requireDb();
  await Promise.all(departmentIds.map((id, index) => db.update(workflowDepartments).set({ sortOrder: (index + 1) * 10 }).where(eq(workflowDepartments.id, id))));
  return getWorkflowDepartments();
}
