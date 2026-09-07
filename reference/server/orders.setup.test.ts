import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({
  addOrderComment: vi.fn(), addOrderAttachment: vi.fn(), createOrder: vi.fn(), createSampleJobOrder: vi.fn(), getBoardOrders: vi.fn(), getDashboardOrders: vi.fn(), getMeasurementUnits: vi.fn(), getProductionMachines: vi.fn(), getWorkflowDepartments: vi.fn(), getOrderTypes: vi.fn(), getOrderById: vi.fn(), getOrderDetail: vi.fn(), searchCustomers: vi.fn(), takeOrder: vi.fn(), updateOrderDetails: vi.fn(), updateOrderStatus: vi.fn(),
}));

vi.mock("./db", () => mocks);

import { ordersRouter } from "./routers/orders";

function context(): TrpcContext {
  return {
    user: { id: 1, openId: "admin", name: "Admin", email: "admin@example.com", loginMethod: "manus", role: "admin", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
    req: { protocol: "https", headers: {} } as TrpcContext["req"], res: {} as TrpcContext["res"],
  };
}

describe("orders.newOrderSetup", () => {
  it("loads the New Order customer, unit, machine, and active workflow dependencies together", async () => {
    mocks.getMeasurementUnits.mockResolvedValue([{ id: 1, name: "Pieces" }]);
    mocks.getProductionMachines.mockResolvedValue([{ id: 1, name: "Heidelberg SM 74" }]);
    mocks.getWorkflowDepartments.mockResolvedValue([{ id: 1, code: "design", name: "Design" }]);
    mocks.searchCustomers.mockResolvedValue([{ id: 1, contactPerson: "Sanjeet" }]);
    mocks.getOrderTypes.mockResolvedValue([]);

    const result = await ordersRouter.createCaller(context()).newOrderSetup();

    expect(result).toEqual({ units: [{ id: 1, name: "Pieces" }], machines: [{ id: 1, name: "Heidelberg SM 74" }], departments: [{ id: 1, code: "design", name: "Design" }], customers: [{ id: 1, contactPerson: "Sanjeet" }], orderTypes: [] });
    expect(mocks.getMeasurementUnits).toHaveBeenCalledOnce();
    expect(mocks.getProductionMachines).toHaveBeenCalledOnce();
    expect(mocks.getWorkflowDepartments).toHaveBeenCalledOnce();
    expect(mocks.searchCustomers).toHaveBeenCalledWith("");
    expect(mocks.getOrderTypes).toHaveBeenCalledOnce();
  });
});

describe("editable job orders", () => {

  it("accepts a complete Nepali production-form submission including restored size and internal notes", async () => {
    mocks.createOrder.mockResolvedValue({ id: 12, orderNumber: "PF-TEST", currentDepartment: "design", status: "open" });
    const result = await ordersRouter.createCaller(context()).create({
      customerId: 3,
      clientName: "नेपाल प्रिन्ट हाउस",
      clientPhone: "9800000000",
      projectTitle: "उत्पादन फारम जाँच",
      designDetails: "सामान्य डिजाइन",
      printMaterial: "Art paper",
      size: "A4 portrait",
      quantity: 250,
      measurementUnit: "copies",
      machineId: 1,
      preparedSize: "210 × 297 mm",
      specialInstructions: "पहिले प्रुफ स्वीकृत गर्नुहोस्",
      productionItems: [{ description: "कभर", pageCount: "4", paperQuality: "Art card", fullSheetSize: "25 × 36 in", gsm: "300", paperQuantity: "250", cutSize: "A4", impressions: "500", plateCount: "4", color: "4/4", machineName: "Heidelberg SM 74", remarks: "Matte" }, { description: "भित्री पृष्ठ", pageCount: "24", paperQuality: "Maplitho", fullSheetSize: "20 × 30 in", gsm: "100", paperQuantity: "2,000", cutSize: "A4", impressions: "1,000", plateCount: "2", color: "1/1", machineName: "Konica Minolta C3070", remarks: "Digital proof" }],
      extraProductionDetails: { finalQuantity: "250", lamination: "Matte" },
      finishing: "Perfect binding",
      notes: "आन्तरिक जाँचका लागि नोट",
      priority: "rush",
      orderDate: new Date("2026-08-27T12:00:00Z"),
      dueDate: new Date("2026-09-01T12:00:00Z"),
      initialDepartment: "design",
      orderTypeId: 2,
    });
    expect(result).toEqual({ id: 12, orderNumber: "PF-TEST", currentDepartment: "design", status: "open" });
    expect(mocks.createOrder).toHaveBeenCalledWith(expect.objectContaining({ projectTitle: "उत्पादन फारम जाँच", size: "A4 portrait", notes: "आन्तरिक जाँचका लागि नोट", quantity: 250, machineId: 1, orderDate: new Date("2026-08-27T12:00:00Z"), productionItems: expect.arrayContaining([expect.objectContaining({ color: "4/4", machineName: "Heidelberg SM 74" }), expect.objectContaining({ color: "1/1", machineName: "Konica Minolta C3070" })]), initialDepartment: "design", orderTypeId: 2 }), expect.objectContaining({ role: "admin" }));
  });

  it("lets an administrator save production details without changing workflow controls", async () => {
    mocks.getOrderById.mockResolvedValue({ id: 4, currentDepartment: "print", status: "started" });
    mocks.updateOrderDetails.mockResolvedValue({ id: 4, projectTitle: "Updated catalogue" });
    const result = await ordersRouter.createCaller(context()).update({ orderId: 4, data: { clientName: "Sample Client", projectTitle: "Updated catalogue", quantity: 250, machineId: 1, orderDate: new Date("2026-08-27T12:00:00Z"), priority: "rush", orderTypeId: 3 } });
    expect(result).toEqual({ id: 4, projectTitle: "Updated catalogue" });
    expect(mocks.updateOrderDetails).toHaveBeenCalledWith(expect.objectContaining({ id: 4, currentDepartment: "print", status: "started" }), expect.objectContaining({ projectTitle: "Updated catalogue", quantity: 250, machineId: 1, orderDate: new Date("2026-08-27T12:00:00Z"), orderTypeId: 3 }), expect.objectContaining({ role: "admin" }));
  });

  it("creates one reusable complete sample job order for an administrator", async () => {
    mocks.createSampleJobOrder.mockResolvedValue({ id: 9, projectTitle: "Sample: Himalayan Coffee Product Catalogue" });
    await expect(ordersRouter.createCaller(context()).createSample()).resolves.toEqual({ id: 9, projectTitle: "Sample: Himalayan Coffee Product Catalogue" });
  });
});
