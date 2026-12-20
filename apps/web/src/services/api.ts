
export interface UserSession {
  id: string;
  username?: string;
  employeeCode: string;
  nameNepali: string;
  email?: string;
  phone?: string;
  role: UserRole;
  designationNepali: string;
  departmentId?: string;
  department?: {
    id: string;
    nameNepali: string;
    code: string;
  };
  permissions: string[];
}

export interface PermissionItem {
  key: string;
  label: string;
  category: string;
}

export interface RolePermissionConfig {
  key: string;
  label: string;
  dept: string;
  permissions: string[];
}

export interface RolePermissionsMatrix {
  permissionsList: PermissionItem[];
  roles: RolePermissionConfig[];
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface Department {
  id: string;
  code: string;
  nameNepali: string;
  iconKey: string;
  color: string;
  headUserId?: string;
  sortOrder: number;
  isActive: boolean;
}

export type UserRole = string;

export interface Role {
  id: string;
  code: string;
  nameNepali: string;
  nameEnglish: string;
  departmentId?: string | null;
  departmentRecord?: Department;
  description?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Employee {
  id: string;
  accountCode?: string | null;
  username?: string;
  employeeCode: string;
  nameNepali: string;
  email?: string;
  phone: string;
  departmentId?: string;
  department?: Department;
  designationNepali: string;
  role: UserRole;
  roleId?: string;
  roleRecord?: Role;
  joiningDate?: string;
  isActive: boolean;
  /** Write-only when creating or resetting an employee login. */
  password?: string;
}

export interface Customer {
  id: string;
  accountCode?: string | null;
  companyName?: string;
  contactPerson: string;
  pan?: string;
  mobile?: string;
  email?: string;
  address?: string;
  createdAt?: string;
}

export interface SetupParameter {
  id: string;
  group: 'machine' | 'measurement_unit' | 'finishing' | string;
  uniqueIdentifier: string;
  title: string;
  slug: string;
  orderby: number;
  isActive: boolean;
  detail?: Record<string, any>;
  createdAt?: string;
}

export interface Item {
  id: string;
  sku: string;
  accCode: string;
  title: string;
  detail?: string;
  category?: string;
  unitPrice: number;
  isActive: boolean;
  createdAt?: string;
}

export interface Machine {
  id: string;
  nameNepali: string;
  model?: string;
  uniqueIdentifier?: string;
  slug?: string;
  orderby?: number;
  isActive: boolean;
  createdAt?: string;
}

export interface MeasurementUnit {
  id: string;
  nameNepali: string;
  abbreviation: string;
  uniqueIdentifier?: string;
  slug?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface WorkflowTemplateStep {
  id?: string;
  workflowTemplateId?: string;
  departmentId: string;
  department?: Department;
  sortOrder: number;
  requiredRole?: string;
}

export interface WorkflowTemplate {
  id: string;
  code: string;
  nameNepali: string;
  description?: string;
  isActive: boolean;
  isDefault: boolean;
  steps: WorkflowTemplateStep[];
}

export interface JobOrder {
  id: string;
  orderNumber: string;
  trackingCode?: string;
  parentOrderId?: string | null;
  parentOrder?: JobOrder | null;
  isPartial?: boolean;
  batchSuffix?: string | null;
  orderTypeId?: string;
  workflowTemplateId?: string;
  workflowTemplate?: WorkflowTemplate;
  customWorkflowStages?: Array<{
    departmentCode: string;
    departmentName: string;
    sortOrder: number;
  }>;
  customerId?: string;
  customer?: Customer;
  jobTitle: string;
  customerName: string;
  phone?: string;
  paperType: string;
  quantity: number;
  stage: string;
  currentDepartmentCode?: string;
  status?: string;
  priority?: string;
  deliveryDate?: string;
  productionItems?: any[];
  extraProductionDetails?: any;
  assignedToEmployeeId?: string | null;
  assignedToEmployee?: Employee;
  assignedToName?: string | null;
  companyId?: string | null;
  company?: Company | null;
  notes?: string;
  createdAt: string;
}

export interface Company {
  id: string;
  name: string;
  nameEn?: string | null;
  code?: string | null;
  pan?: string | null;
  vat?: string | null;
  address?: string | null;
  dispatchFrom?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  authorizedSignatoryName?: string | null;
  logo?: string | null;
  dispatchPrefix: string;
  dispatchSuffix: string;
  dispatchSnPad: number;
  dispatchTerms?: string | null;
  isDefault: boolean;
  isActive: boolean;
  metadata?: Record<string, string>;
  lastChalaniNumber?: number;
  nextChalaniNumber?: number;
}

export interface DispatchItem {
  sn: number;
  product: string;
  quantity: number | string;
  unit?: string;
  rate?: string;
  amount?: string;
  remarks?: string;
}

export interface DispatchOrder {
  id: string;
  orderId: string;
  order?: JobOrder;
  dispatchNumber: string;
  dispatchDate: string;
  companyId?: string | null;
  company?: Company | null;
  chalaniSeq?: number | null;
  createdByUserId?: string | null;
  createdByName: string;
  transportMode?: string;
  vehicleNumber?: string;
  driverName?: string;
  driverPhone?: string;
  items: DispatchItem[];
  totalQuantity: number;
  notes?: string;
  receiverSignatureName?: string;
  authorizedSignatureName?: string;
  status: string;
  createdAt: string;
  updatedAt?: string;
}

export interface OrderBillStatus {
  id: string | null;
  orderId: string;
  status: 'added' | 'not_added';
  billAdded: boolean;
  exists: boolean;
  updatedAt?: string | null;
}

export interface OrderActivity {
  id: string;
  orderId?: string | null;
  actorUserId?: string | null;
  actorName?: string;
  assignedEmployeeId?: string | null;
  assignedEmployee?: Employee;
  department?: string;
  departmentRecord?: Department;
  fromDepartmentRecord?: Department;
  toDepartmentRecord?: Department;
  activityType: string;
  message: string;
  fromDepartment?: string;
  toDepartment?: string;
  fromStatus?: string;
  toStatus?: string;
  createdAt: string;
}

export interface PublicOrderStatus {
  orderNumber: string;
  jobTitle: string;
  paperType: string;
  quantity: number;
  stage: string;
  status: string;
  currentDepartmentCode?: string;
  workflowStages: Array<{ code: string; name: string }>;
  deliveryDate?: string;
  createdAt: string;
  timeline: Array<{ activityType: string; stage: string; departmentCode?: string; occurredAt: string }>;
}


export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerName: string;
  jobOrderId?: string;
  subtotal: number;
  vatAmount: number;
  grandTotal: number;
  paymentStatus: 'भुक्तानी_भयो' | 'आंशिक' | 'बाँकी';
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  recipientUserId: string;
  actorUserId?: string | null;
  orderId?: string | null;
  type:
    | 'order_created'
    | 'task_assigned'
    | 'task_started'
    | 'task_completed'
    | 'task_dropped'
    | 'process_moved'
    | 'partial_received'
    | 'dispatch_generated'
    | 'note_added'
    | 'order_updated';
  title: string;
  message: string;
  actionUrl?: string | null;
  departmentCode?: string | null;
  isRead: boolean;
  readAt?: string | null;
  metadata?: Record<string, any> | null;
  createdAt: string;
}

export interface NotificationsResponse {
  items: NotificationItem[];
  unreadCount: number;
  total: number;
}

export interface AccountItem {
  id: string;
  accountNumber: string;
  nameNepali: string;
  type: 'सम्पत्ति' | 'दायित्व' | 'आम्दानी' | 'खर्च';
  balance: number;
}

const BASE_URL = '/api/v1';

export function resolveCompanyLogoUrl(logo?: string | null): string | null {
  return logo || null;
}

export function getActiveRole(): UserRole {
  return (localStorage.getItem('printflow_user_role') as UserRole) || '';
}

export function setActiveRole(role: UserRole): void {
  localStorage.setItem('printflow_user_role', role);
}

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem('printflow_token');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as any) || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    headers,
    ...options,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    const err = new Error(errorBody.message || errorBody.error || `अनुरोध असफल भयो (${res.status})`);
    (err as any).status = res.status;
    throw err;
  }
  const body: ApiResponse<T> = await res.json();
  return body.data;
}

async function fetchPublicJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new Error(errorBody.message || `अनुरोध असफल भयो (${res.status})`);
  }
  const body: ApiResponse<T> = await res.json();
  return body.data;
}

// Print Operations & Enterprise Setup API
export const api = {
  // -------------------------------------------------------------
  // Authentication & Permissions
  // -------------------------------------------------------------
  login: async (identifier: string, password?: string): Promise<{ token: string; user: UserSession }> => {
    return fetchJson<{ token: string; user: UserSession }>(`${BASE_URL}/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
  },

  getMe: async (): Promise<UserSession> => {
    return fetchJson<UserSession>(`${BASE_URL}/auth/me`);
  },

  logout: async (): Promise<{ loggedOut: boolean }> => {
    return fetchJson<{ loggedOut: boolean }>(`${BASE_URL}/auth/logout`, {
      method: 'POST',
    });
  },
  changePassword: (currentPassword: string, newPassword: string) =>
    fetchJson<null>(`${BASE_URL}/auth/change-password`, { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }),

  getRolePermissions: async (): Promise<RolePermissionsMatrix> => {
    return fetchJson<RolePermissionsMatrix>(`${BASE_URL}/settings/permissions`);
  },

  updateRolePermissions: async (role: string, permissions: string[]): Promise<any> => {
    return fetchJson(`${BASE_URL}/settings/permissions/${role}`, {
      method: 'PUT',
      body: JSON.stringify({ permissions }),
    });
  },

  resetRolePermissions: async (): Promise<any> => {
    return fetchJson(`${BASE_URL}/settings/permissions/reset`, {
      method: 'POST',
    });
  },

  // Health
  getHealth: () =>
    fetchJson<{
      status: string;
      application: string;
      version: string;
      database: string;
      activeUser: any;
      timestamp: string;
    }>(`${BASE_URL}/health`),

  // Setup: Departments & Order Types
  getDepartments: () => fetchJson<Department[]>(`${BASE_URL}/settings/departments`),
  createDepartment: (data: Partial<Department>) =>
    fetchJson<Department>(`${BASE_URL}/settings/departments`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateDepartment: (id: string, data: Partial<Department>) =>
    fetchJson<Department>(`${BASE_URL}/settings/departments/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteDepartment: (id: string) => fetchJson(`${BASE_URL}/settings/departments/${id}`, { method: 'DELETE' }),
  getRoles: () => fetchJson<Role[]>(`${BASE_URL}/settings/roles`),
  createRole: (data: Partial<Role>) =>
    fetchJson<Role>(`${BASE_URL}/settings/roles`, { method: 'POST', body: JSON.stringify(data) }),
  updateRole: (id: string, data: Partial<Role>) =>
    fetchJson<Role>(`${BASE_URL}/settings/roles/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteRole: (id: string) => fetchJson(`${BASE_URL}/settings/roles/${id}`, { method: 'DELETE' }),
  getOrderTypes: () => fetchJson<any[]>(`${BASE_URL}/settings/order-types`),

  // Setup: Unified Parameters (Machines, Measurement Units, Finishing)
  getParameters: (group?: string) =>
    fetchJson<SetupParameter[]>(
      `${BASE_URL}/settings/parameters${group ? `?group=${encodeURIComponent(group)}` : ''}`
    ),
  createParameter: (data: Partial<SetupParameter>) =>
    fetchJson<SetupParameter>(`${BASE_URL}/settings/parameters`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateParameter: (id: string, data: Partial<SetupParameter>) =>
    fetchJson<SetupParameter>(`${BASE_URL}/settings/parameters/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteParameter: (id: string) =>
    fetchJson<any>(`${BASE_URL}/settings/parameters/${id}`, {
      method: 'DELETE',
    }),

  // Setup: Items Management (SKU, ACCOUNT_CODE, Title, Detail)
  getItems: (q?: string) =>
    fetchJson<Item[]>(`${BASE_URL}/settings/items${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  createItem: (data: Partial<Item>) =>
    fetchJson<Item>(`${BASE_URL}/settings/items`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateItem: (id: string, data: Partial<Item>) =>
    fetchJson<Item>(`${BASE_URL}/settings/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteItem: (id: string) =>
    fetchJson<any>(`${BASE_URL}/settings/items/${id}`, {
      method: 'DELETE',
    }),

  // Setup: Production Machines (मेशिन प्रविष्टि)
  getMachines: () => fetchJson<Machine[]>(`${BASE_URL}/settings/machines`),
  createMachine: (data: Partial<Machine>) =>
    fetchJson<Machine>(`${BASE_URL}/settings/machines`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateMachine: (id: string, data: Partial<Machine>) =>
    fetchJson<Machine>(`${BASE_URL}/settings/machines/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteMachine: (id: string) =>
    fetchJson<any>(`${BASE_URL}/settings/machines/${id}`, {
      method: 'DELETE',
    }),

  // Setup: Clients / Customers (ग्राहक दर्ता)
  getCustomers: (q?: string) =>
    fetchJson<Customer[]>(`${BASE_URL}/settings/customers${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  createCustomer: (data: Partial<Customer>) =>
    fetchJson<Customer>(`${BASE_URL}/settings/customers`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateCustomer: (id: string, data: Partial<Customer>) =>
    fetchJson<Customer>(`${BASE_URL}/settings/customers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteCustomer: (id: string) =>
    fetchJson<any>(`${BASE_URL}/settings/customers/${id}`, {
      method: 'DELETE',
    }),

  // Setup: Staff / Employees (कर्मचारी तथा अपरेटर - RBAC)
  getEmployees: () => fetchJson<Employee[]>(`${BASE_URL}/settings/employees`),
  createEmployee: (data: Partial<Employee>) =>
    fetchJson<Employee>(`${BASE_URL}/settings/employees`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateEmployee: (id: string, data: Partial<Employee>) =>
    fetchJson<Employee>(`${BASE_URL}/settings/employees/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteEmployee: (id: string) =>
    fetchJson<any>(`${BASE_URL}/settings/employees/${id}`, {
      method: 'DELETE',
    }),

  // Setup: Measurement Units (मापन एकाइहरू)
  getUnits: () => fetchJson<MeasurementUnit[]>(`${BASE_URL}/settings/units`),
  createUnit: (data: Partial<MeasurementUnit>) =>
    fetchJson<MeasurementUnit>(`${BASE_URL}/settings/units`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Setup: Workflow Stage Templates (कार्यप्रवाह चरण ढाँचाहरू)
  getWorkflowTemplates: () => fetchJson<WorkflowTemplate[]>(`${BASE_URL}/settings/workflow-templates`),
  createWorkflowTemplate: (data: Partial<WorkflowTemplate>) =>
    fetchJson<WorkflowTemplate>(`${BASE_URL}/settings/workflow-templates`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateWorkflowTemplate: (id: string, data: Partial<WorkflowTemplate>) =>
    fetchJson<WorkflowTemplate>(`${BASE_URL}/settings/workflow-templates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteWorkflowTemplate: (id: string) =>
    fetchJson<any>(`${BASE_URL}/settings/workflow-templates/${id}`, {
      method: 'DELETE',
    }),

  // Orders
  getOrders: () => fetchJson<JobOrder[]>(`${BASE_URL}/print-ops/orders`),
  getOrderById: (id: string) => fetchJson<JobOrder>(`${BASE_URL}/print-ops/orders/${id}`),
  getOrderBillStatus: (id: string) =>
    fetchJson<OrderBillStatus>(`${BASE_URL}/print-ops/orders/${id}/bill-status`),
  updateOrderBillStatus: (id: string, status: 'added' | 'not_added') =>
    fetchJson<OrderBillStatus>(`${BASE_URL}/print-ops/orders/${id}/bill-status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  getOrderByNumberOrCode: (idOrNumber: string) =>
    fetchJson<JobOrder>(`${BASE_URL}/print-ops/orders/${encodeURIComponent(idOrNumber)}`),
  getOrderActivities: (idOrNumber: string) =>
    fetchJson<OrderActivity[]>(`${BASE_URL}/print-ops/orders/${encodeURIComponent(idOrNumber)}/activities`),
  getPublicOrderStatus: (orderNumber: string) =>
    fetchPublicJson<PublicOrderStatus>(`${BASE_URL}/public/order-status/${encodeURIComponent(orderNumber)}`),
  createOrder: (data: Partial<JobOrder>) =>
    fetchJson<JobOrder>(`${BASE_URL}/print-ops/orders`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateOrder: (id: string, data: Partial<JobOrder>) =>
    fetchJson<JobOrder>(`${BASE_URL}/print-ops/orders/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  getOrderEditLogs: (id: string) =>
    fetchJson<any[]>(`${BASE_URL}/print-ops/orders/${id}/edit-logs`),
  updateOrderStatus: (id: string, stage: string) =>
    fetchJson<JobOrder>(`${BASE_URL}/print-ops/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ stage }),
    }),
  takeOrderOwnership: (id: string) =>
    fetchJson<JobOrder>(`${BASE_URL}/print-ops/orders/${id}/ownership`, { method: 'PATCH' }),
  assignOrder: (id: string, target: string | { employeeId?: string; assignedToName?: string }) =>
    fetchJson<JobOrder>(`${BASE_URL}/print-ops/orders/${id}/assignment`, {
      method: 'PATCH',
      body: JSON.stringify(typeof target === 'string' ? { employeeId: target } : target),
    }),
  dropOrderOwnership: (id: string) =>
    fetchJson<JobOrder>(`${BASE_URL}/print-ops/orders/${id}/ownership`, { method: 'DELETE' }),
  moveOrderToNextDepartment: (id: string) =>
    fetchJson<JobOrder>(`${BASE_URL}/print-ops/orders/${id}/department`, { method: 'PATCH' }),
  partialAdvanceOrder: (id: string, data: { remarks: string; partialQuantity?: number }) =>
    fetchJson<JobOrder>(`${BASE_URL}/print-ops/orders/${id}/partial-advance`, {
      method: 'POST',
      body: JSON.stringify({ remarks: data.remarks, partial_quantity: data.partialQuantity }),
    }),
  recordDispatchGenerated: (id: string) =>
    fetchJson<OrderActivity>(`${BASE_URL}/print-ops/orders/${id}/dispatch`, { method: 'POST' }),
  getOrderDispatches: (orderId: string) =>
    fetchJson<DispatchOrder[]>(`${BASE_URL}/print-ops/orders/${orderId}/dispatches`),
  getDispatchDraft: (orderId: string) =>
    fetchJson<DispatchOrder | null>(`${BASE_URL}/print-ops/orders/${orderId}/dispatches/draft`),
  saveDispatchDraft: (orderId: string, data: Partial<DispatchOrder>) =>
    fetchJson<DispatchOrder>(`${BASE_URL}/print-ops/orders/${orderId}/dispatches/draft`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  createDispatchOrder: (orderId: string, data: Partial<DispatchOrder> & { markCompleted?: boolean; draftId?: string }) =>
    fetchJson<DispatchOrder>(`${BASE_URL}/print-ops/orders/${orderId}/dispatches`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getDispatchById: (dispatchId: string) =>
    fetchJson<DispatchOrder>(`${BASE_URL}/print-ops/dispatches/${dispatchId}`),
  updateDispatchOrder: (dispatchId: string, data: Partial<DispatchOrder>) =>
    fetchJson<DispatchOrder>(`${BASE_URL}/print-ops/dispatches/${dispatchId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  recordPdfDownloaded: (id: string) =>
    fetchJson<OrderActivity>(`${BASE_URL}/print-ops/orders/${id}/events/pdf-downloaded`, { method: 'POST' }),
  addOrderNote: (id: string, note: string) =>
    fetchJson<OrderActivity>(`${BASE_URL}/print-ops/orders/${id}/activities`, { method: 'POST', body: JSON.stringify({ note }) }),

  // Accounting
  getInvoices: () => fetchJson<Invoice[]>(`${BASE_URL}/accounting/invoices`),
  createInvoice: (data: Partial<Invoice>) =>
    fetchJson<Invoice>(`${BASE_URL}/accounting/invoices`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getAccounts: () => fetchJson<AccountItem[]>(`${BASE_URL}/accounting/accounts`),

  // Drafted Lists (unrecorded customers & products)
  getDraftedLists: (type?: string) =>
    fetchJson<any[]>(`${BASE_URL}/print-ops/drafted-lists${type ? `?type=${encodeURIComponent(type)}` : ''}`),

  // Company Info & Metadata
  getCompanyInfo: () =>
    fetchJson<Record<string, string>>(`${BASE_URL}/settings/company-info`),
  updateCompanyInfo: (data: Record<string, string>) =>
    fetchJson<Record<string, string>>(`${BASE_URL}/settings/company-info`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getDispatchNumberPreview: (companyId?: string) =>
    fetchJson<{ nextNumber: string; prefix: string; suffix: string; sn: number; companyId?: string }>(
      `${BASE_URL}/settings/company-info/dispatch-number-preview${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ''}`
    ),

  // Multi-Company Management
  getCompanies: () =>
    fetchJson<Company[]>(`${BASE_URL}/settings/companies`),
  createCompany: (data: Partial<Company> & { metadata?: Record<string, string> }) =>
    fetchJson<Company>(`${BASE_URL}/settings/companies`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateCompany: (id: string, data: Partial<Company> & { metadata?: Record<string, string> }) =>
    fetchJson<Company>(`${BASE_URL}/settings/companies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteCompany: (id: string) =>
    fetchJson<{ deleted: boolean }>(`${BASE_URL}/settings/companies/${id}`, {
      method: 'DELETE',
    }),
  uploadCompanyLogo: (id: string, logo: string) =>
    fetchJson<Company>(`${BASE_URL}/settings/companies/${id}/logo`, {
      method: 'POST',
      body: JSON.stringify({ logo }),
    }),
  deleteCompanyLogo: (id: string) =>
    fetchJson<Company>(`${BASE_URL}/settings/companies/${id}/logo`, {
      method: 'DELETE',
    }),

  // Notifications & Web Push
  getNotifications: (params?: { limit?: number; offset?: number; unreadOnly?: boolean }) => {
    const query = new URLSearchParams();
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.offset) query.set('offset', String(params.offset));
    if (params?.unreadOnly) query.set('unreadOnly', 'true');
    const qs = query.toString();
    return fetchJson<NotificationsResponse>(`${BASE_URL}/notifications${qs ? `?${qs}` : ''}`);
  },
  getUnreadNotificationCount: () =>
    fetchJson<{ unreadCount: number }>(`${BASE_URL}/notifications/unread-count`),
  markNotificationRead: (id: string) =>
    fetchJson<NotificationItem>(`${BASE_URL}/notifications/${id}/read`, {
      method: 'PATCH',
    }),
  markAllNotificationsRead: () =>
    fetchJson<{ updatedCount: number }>(`${BASE_URL}/notifications/read-all`, {
      method: 'PATCH',
    }),
  deleteNotification: (id: string) =>
    fetchJson<{ deleted: boolean }>(`${BASE_URL}/notifications/${id}`, {
      method: 'DELETE',
    }),
  clearAllNotifications: () =>
    fetchJson<{ deletedCount: number }>(`${BASE_URL}/notifications`, {
      method: 'DELETE',
    }),
  getVapidPublicKey: () =>
    fetchJson<{ enabled: boolean; publicKey: string | null }>(`${BASE_URL}/notifications/push/vapid-public-key`),
  subscribePush: (subscription: PushSubscriptionJSON) =>
    fetchJson<{ id: string; active: boolean }>(`${BASE_URL}/notifications/push/subscribe`, {
      method: 'POST',
      body: JSON.stringify(subscription),
    }),
  unsubscribePush: (endpoint: string) =>
    fetchJson<{ removed: boolean }>(`${BASE_URL}/notifications/push/unsubscribe`, {
      method: 'DELETE',
      body: JSON.stringify({ endpoint }),
    }),
};
