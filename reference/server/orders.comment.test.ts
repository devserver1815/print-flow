import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({ addOrderComment: vi.fn(), addOrderAttachment: vi.fn(), createOrder: vi.fn(), getBoardOrders: vi.fn(), getDashboardOrders: vi.fn(), getMeasurementUnits: vi.fn(), getWorkflowDepartments: vi.fn(), getOrderById: vi.fn(), getOrderDetail: vi.fn(), searchCustomers: vi.fn(), takeOrder: vi.fn(), updateOrderStatus: vi.fn() }));
vi.mock("./db", () => mocks);
import { ordersRouter } from "./routers/orders";

const ctx: TrpcContext = { user: { id: 2, openId: "member", name: "Board member", email: "member@example.com", loginMethod: "manus", role: "print", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: {} as TrpcContext["res"] };

describe("orders.comment", () => {
  it("allows a signed-in user to add a comment to a visible task", async () => {
    const order = { id: 41, currentDepartment: "design" };
    mocks.getOrderById.mockResolvedValue(order);
    mocks.addOrderComment.mockResolvedValue({ success: true });
    await expect(ordersRouter.createCaller(ctx).comment({ orderId: 41, message: "Proof needs client approval." })).resolves.toEqual({ success: true });
    expect(mocks.addOrderComment).toHaveBeenCalledWith(order, "Proof needs client approval.", ctx.user);
  });

  it("allows the owning department to start an open Kanban task", async () => {
    const order = { id: 42, currentDepartment: "print", status: "open" };
    mocks.getOrderById.mockResolvedValue(order);
    mocks.updateOrderStatus.mockResolvedValue({ ...order, status: "started" });
    await expect(ordersRouter.createCaller(ctx).updateStatus({ orderId: 42, status: "started" })).resolves.toEqual({ ...order, status: "started" });
    expect(mocks.updateOrderStatus).toHaveBeenCalledWith(order, "started", ctx.user);
  });

  it("hands a completed task to the next department as an Open task", async () => {
    const designOrder = { id: 43, currentDepartment: "design", status: "started" };
    const printQueueOrder = { ...designOrder, currentDepartment: "print", status: "open", assignedToUserId: null };
    mocks.getOrderById.mockResolvedValue(designOrder);
    mocks.updateOrderStatus.mockResolvedValue(printQueueOrder);
    await expect(ordersRouter.createCaller({ ...ctx, user: { ...ctx.user!, role: "design" } }).updateStatus({ orderId: 43, status: "completed" })).resolves.toEqual(printQueueOrder);
    expect(mocks.updateOrderStatus).toHaveBeenCalledWith(designOrder, "completed", expect.objectContaining({ role: "design" }));
  });
});
