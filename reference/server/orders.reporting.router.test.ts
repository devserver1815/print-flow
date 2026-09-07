import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({ getDashboardOrders: vi.fn(), getReportActivities: vi.fn(), getPublicOrderProgress: vi.fn() }));
vi.mock("./db", () => ({
  getDashboardOrders: mocks.getDashboardOrders,
  getReportActivities: mocks.getReportActivities,
  getPublicOrderProgress: mocks.getPublicOrderProgress,
  getMeasurementUnits: vi.fn(), getWorkflowDepartments: vi.fn(), searchCustomers: vi.fn(), getOrderById: vi.fn(), getOrderDetail: vi.fn(), createOrder: vi.fn(), takeOrder: vi.fn(), updateOrderStatus: vi.fn(), addOrderAttachment: vi.fn(), addOrderComment: vi.fn(),
}));
import { ordersRouter } from "./routers/orders";

const user = { id: 2, openId: "viewer", name: "Viewer", email: "viewer@test", loginMethod: "manus", role: "print" as const, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
const context = { user, req: { protocol: "https", headers: {} }, res: {} } as TrpcContext;
const adminContext = { ...context, user: { ...user, id: 1, role: "admin" as const } } as TrpcContext;

describe("order completion and reporting procedures", () => {
  it("returns only final completed delivery jobs to every signed-in user", async () => {
    mocks.getDashboardOrders.mockResolvedValue([{ id: 1, currentDepartment: "delivery", status: "completed" }, { id: 2, currentDepartment: "print", status: "completed" }]);
    await expect(ordersRouter.createCaller(context).completedDelivery()).resolves.toEqual([{ id: 1, currentDepartment: "delivery", status: "completed" }]);
  });
  it("restricts report aggregation to administrators", async () => {
    await expect(ordersRouter.createCaller(context).report()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("returns detailed administrator metrics, comparisons, and lifecycle throughput", async () => {
    const now = new Date();
    mocks.getDashboardOrders.mockResolvedValue([{ id: 3, orderNumber: "PF-TEST", projectTitle: "Report test", clientName: "Client", createdAt: now, updatedAt: now, currentDepartment: "delivery", status: "completed", priority: "standard", dueDate: null }]);
    mocks.getReportActivities.mockResolvedValue([{ activityType: "status_changed", department: "delivery", toStatus: "completed", createdAt: now }]);
    const report = await ordersRouter.createCaller(adminContext).report();
    expect(report).toMatchObject({
      periodComparison: { current: { newOrders: 1, completedOrders: 1 }, previous: { newOrders: 0, completedOrders: 0 }, delta: { newOrders: 1, completedOrders: 1 } },
      departmentThroughput: [{ department: "delivery", current: 1, previous: 0, change: 1 }],
      delivery: { completedAllTime: 1, completedLast7Days: 1 },
    });
  });
  it("returns the public tracking record without requiring an authenticated user", async () => {
    mocks.getPublicOrderProgress.mockResolvedValue({ trackingCode: "TRK-1234567890ABCDEF1234", projectTitle: "Client-safe project", currentDepartment: "print", status: "started", isCompleted: false, stages: [] });
    await expect(ordersRouter.createCaller({ req: { protocol: "https", headers: {} }, res: {} } as TrpcContext).publicProgress({ trackingCode: "TRK-1234567890ABCDEF1234" })).resolves.toMatchObject({ projectTitle: "Client-safe project", currentDepartment: "print", isCompleted: false });
  });
});
