import { boolean, index, int, json, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

export const userRoleValues = ["user", "admin", "design", "print", "post_print", "delivery"] as const;
export const departmentValues = ["design", "print", "post_print", "delivery"] as const;
export const workflowStatusValues = ["open", "started", "completed"] as const;

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: varchar("role", { length: 64 }).default("design").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type UserRole = NonNullable<User["role"]>;

export const customers = mysqlTable(
  "customers",
  {
    id: int("id").autoincrement().primaryKey(),
    companyName: varchar("companyName", { length: 180 }),
    contactPerson: varchar("contactPerson", { length: 160 }).notNull(),
    pan: varchar("pan", { length: 64 }),
    mobile: varchar("mobile", { length: 80 }),
    email: varchar("email", { length: 320 }),
    address: text("address"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("customers_company_idx").on(table.companyName),
    index("customers_contact_idx").on(table.contactPerson),
    index("customers_pan_idx").on(table.pan),
    index("customers_mobile_idx").on(table.mobile),
  ],
);

export type Customer = typeof customers.$inferSelect;

export const measurementUnits = mysqlTable(
  "measurementUnits",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 100 }).notNull().unique(),
    abbreviation: varchar("abbreviation", { length: 24 }).notNull(),
    isActive: boolean("isActive").default(true).notNull(),
    sortOrder: int("sortOrder").default(0).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("measurement_units_active_sort_idx").on(table.isActive, table.sortOrder)],
);

export const productionMachines = mysqlTable(
  "productionMachines",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 120 }).notNull().unique(),
    isActive: boolean("isActive").default(true).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("production_machines_active_name_idx").on(table.isActive, table.name)],
);

export const workflowDepartments = mysqlTable(
  "workflowDepartments",
  {
    id: int("id").autoincrement().primaryKey(),
    code: varchar("code", { length: 64 }).notNull().unique(),
    name: varchar("name", { length: 120 }).notNull(),
    iconKey: varchar("iconKey", { length: 64 }).default("layers-3").notNull(),
    color: varchar("color", { length: 16 }).default("#D9E6F2").notNull(),
    headUserId: int("headUserId"),
    sortOrder: int("sortOrder").default(0).notNull(),
    isActive: boolean("isActive").default(true).notNull(),
    archivedAt: timestamp("archivedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("workflow_departments_active_sort_idx").on(table.isActive, table.sortOrder)],
);

export const orders = mysqlTable(
  "orders",
  {
    id: int("id").autoincrement().primaryKey(),
    orderNumber: varchar("orderNumber", { length: 40 }).notNull().unique(),
    trackingCode: varchar("trackingCode", { length: 48 }).notNull().unique(),
    orderTypeId: int("orderTypeId"),
    workflowTemplateId: int("workflowTemplateId"),
    customerId: int("customerId"),
    clientName: varchar("clientName", { length: 160 }).notNull(),
    clientPhone: varchar("clientPhone", { length: 80 }),
    clientEmail: varchar("clientEmail", { length: 320 }),
    projectTitle: varchar("projectTitle", { length: 200 }).notNull(),
    designDetails: text("designDetails"),
    printMaterial: varchar("printMaterial", { length: 160 }),
    size: varchar("size", { length: 120 }),
    quantity: int("quantity").notNull(),
    measurementUnit: varchar("measurementUnit", { length: 100 }),
    machineId: int("machineId"),
    preparedSize: varchar("preparedSize", { length: 160 }),
    specialInstructions: text("specialInstructions"),
    productionItems: json("productionItems").$type<Array<Record<string, string>>>(),
    extraProductionDetails: json("extraProductionDetails").$type<Record<string, string>>(),
    finishing: text("finishing"),
    notes: text("notes"),
    priority: mysqlEnum("priority", ["standard", "rush", "urgent"]).default("standard").notNull(),
    orderDate: timestamp("orderDate").defaultNow().notNull(),
    dueDate: timestamp("dueDate"),
    currentDepartment: varchar("currentDepartment", { length: 64 }).default("design").notNull(),
    status: mysqlEnum("status", workflowStatusValues).default("open").notNull(),
    assignedToUserId: int("assignedToUserId"),
    createdByUserId: int("createdByUserId").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("orders_department_status_idx").on(table.currentDepartment, table.status),
    index("orders_type_idx").on(table.orderTypeId),
    index("orders_workflow_template_idx").on(table.workflowTemplateId),
    index("orders_customer_idx").on(table.customerId),
    index("orders_machine_idx").on(table.machineId),
    index("orders_assignee_idx").on(table.assignedToUserId),
  ],
);

export type Order = typeof orders.$inferSelect;
export type Department = string;
export type WorkflowStatus = NonNullable<Order["status"]>;

export const workflowTemplates = mysqlTable(
  "workflowTemplates",
  {
    id: int("id").autoincrement().primaryKey(),
    code: varchar("code", { length: 80 }).notNull().unique(),
    name: varchar("name", { length: 160 }).notNull(),
    description: text("description"),
    isActive: boolean("isActive").default(true).notNull(),
    isDefault: boolean("isDefault").default(false).notNull(),
    archivedAt: timestamp("archivedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("workflow_templates_active_idx").on(table.isActive)],
);

export const workflowTemplateSteps = mysqlTable(
  "workflowTemplateSteps",
  {
    id: int("id").autoincrement().primaryKey(),
    workflowTemplateId: int("workflowTemplateId").notNull(),
    departmentId: int("departmentId").notNull(),
    sortOrder: int("sortOrder").default(10).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("workflow_template_steps_flow_sort_idx").on(table.workflowTemplateId, table.sortOrder)],
);

export const orderTypes = mysqlTable(
  "orderTypes",
  {
    id: int("id").autoincrement().primaryKey(),
    code: varchar("code", { length: 80 }).notNull().unique(),
    name: varchar("name", { length: 160 }).notNull(),
    nature: varchar("nature", { length: 120 }).notNull(),
    formKey: varchar("formKey", { length: 80 }).default("print").notNull(),
    formSchema: json("formSchema").$type<Record<string, unknown>>().notNull(),
    workflowTemplateId: int("workflowTemplateId").notNull(),
    isActive: boolean("isActive").default(true).notNull(),
    isDefault: boolean("isDefault").default(false).notNull(),
    archivedAt: timestamp("archivedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [index("order_types_active_sort_idx").on(table.isActive, table.name)],
);

export type OrderType = typeof orderTypes.$inferSelect;
export type WorkflowTemplate = typeof workflowTemplates.$inferSelect;
export type WorkflowTemplateStep = typeof workflowTemplateSteps.$inferSelect;

export const orderActivities = mysqlTable(
  "orderActivities",
  {
    id: int("id").autoincrement().primaryKey(),
    orderId: int("orderId").notNull(),
    actorUserId: int("actorUserId"),
    actorName: varchar("actorName", { length: 160 }),
    department: varchar("department", { length: 64 }),
    activityType: varchar("activityType", { length: 60 }).notNull(),
    message: text("message").notNull(),
    fromDepartment: varchar("fromDepartment", { length: 64 }),
    toDepartment: varchar("toDepartment", { length: 64 }),
    fromStatus: mysqlEnum("fromStatus", workflowStatusValues),
    toStatus: mysqlEnum("toStatus", workflowStatusValues),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("order_activities_order_created_idx").on(table.orderId, table.createdAt)],
);

export const orderFiles = mysqlTable(
  "orderFiles",
  {
    id: int("id").autoincrement().primaryKey(),
    orderId: int("orderId").notNull(),
    fileName: varchar("fileName", { length: 220 }).notNull(),
    fileKey: varchar("fileKey", { length: 512 }).notNull(),
    fileUrl: varchar("fileUrl", { length: 650 }).notNull(),
    mimeType: varchar("mimeType", { length: 140 }).notNull(),
    fileSize: int("fileSize").notNull(),
    category: mysqlEnum("category", ["proof", "source", "reference"]).notNull(),
    uploadedByUserId: int("uploadedByUserId").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("order_files_order_created_idx").on(table.orderId, table.createdAt)],
);
