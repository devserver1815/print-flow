import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const mocks = vi.hoisted(() => ({
  createMeasurementUnit: vi.fn(),
  createProductionMachine: vi.fn(),
  createWorkflowDepartment: vi.fn(),
  archiveWorkflowDepartment: vi.fn(),
  getMeasurementUnits: vi.fn(),
  getProductionMachines: vi.fn(),
  getWorkflowDepartments: vi.fn(),
  updateProductionMachine: vi.fn(),
  updateWorkflowDepartment: vi.fn(),
  updateWorkflowDepartmentOrder: vi.fn(),
}));

vi.mock("./db", () => mocks);

import { settingsRouter } from "./routers/settings";

function context(role: "admin" | "design" = "admin"): TrpcContext {
  return {
    user: { id: 1, openId: "settings-user", name: "Settings Admin", email: "settings@example.com", loginMethod: "manus", role, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("production machine settings", () => {
  it("lists active machines for signed-in production users", async () => {
    mocks.getProductionMachines.mockResolvedValue([{ id: 7, name: "Heidelberg SM 74", isActive: true }]);

    await expect(settingsRouter.createCaller(context("design")).machines()).resolves.toEqual([{ id: 7, name: "Heidelberg SM 74", isActive: true }]);
    expect(mocks.getProductionMachines).toHaveBeenCalledOnce();
  });

  it("allows administrators to add a named production machine", async () => {
    mocks.createProductionMachine.mockResolvedValue({ id: 8, name: "Konica Minolta C3070", isActive: true });

    await expect(settingsRouter.createCaller(context()).createMachine({ name: "  Konica Minolta C3070  " })).resolves.toEqual({ id: 8, name: "Konica Minolta C3070", isActive: true });
    expect(mocks.createProductionMachine).toHaveBeenCalledWith({ name: "Konica Minolta C3070" });
  });

  it("allows administrators to rename and deactivate a machine without deleting its history", async () => {
    mocks.updateProductionMachine.mockResolvedValue({ id: 8, name: "Konica Minolta C3070P", isActive: false });

    await expect(settingsRouter.createCaller(context()).updateMachine({ machineId: 8, name: "Konica Minolta C3070P", isActive: false })).resolves.toEqual({ id: 8, name: "Konica Minolta C3070P", isActive: false });
    expect(mocks.updateProductionMachine).toHaveBeenCalledWith({ machineId: 8, name: "Konica Minolta C3070P", isActive: false });
  });
});
