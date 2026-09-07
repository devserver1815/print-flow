export type TrackableOrder = {
  trackingCode: string;
  projectTitle: string;
  currentDepartment: string;
  status: "open" | "started" | "completed";
  createdAt: Date | string;
  updatedAt: Date | string;
};

export type TrackingStage = { code: string; name: string };

export function createTrackingCode(randomUuid = () => crypto.randomUUID()) {
  return `TRK-${randomUuid().replace(/-/g, "").slice(0, 20).toUpperCase()}`;
}

export function toPublicOrderProgress(order: TrackableOrder, stages: TrackingStage[]) {
  const currentIndex = stages.findIndex(stage => stage.code === order.currentDepartment);
  const isFinalDelivery = order.status === "completed" && currentIndex === stages.length - 1;
  return {
    trackingCode: order.trackingCode,
    projectTitle: order.projectTitle,
    currentDepartment: order.currentDepartment,
    status: order.status,
    isCompleted: isFinalDelivery,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    stages: stages.map((stage, index) => ({
      code: stage.code,
      name: stage.name,
      state: isFinalDelivery || index < currentIndex ? "completed" : index === currentIndex ? "current" : "upcoming",
    })),
  };
}
