export type WorkflowStageInput = { code: string; name: string; iconKey?: string | null };
export type WorkflowStageDisplay = WorkflowStageInput & { state: "complete" | "current" | "upcoming" };

export function buildWorkflowStageDisplay(stages: WorkflowStageInput[], currentDepartment: string, status: string): WorkflowStageDisplay[] {
  const currentIndex = stages.findIndex(stage => stage.code === currentDepartment);
  const finalComplete = status === "completed" && currentIndex === stages.length - 1;
  return stages.map((stage, index) => ({
    ...stage,
    state: index < currentIndex || finalComplete ? "complete" : index === currentIndex ? "current" : "upcoming",
  }));
}

export function orderUrgencyTone(priority: "standard" | "rush" | "urgent") {
  return priority === "urgent" ? "bg-rose-100 text-rose-800" : priority === "rush" ? "bg-amber-100 text-amber-800" : "bg-stone-200 text-stone-700";
}
