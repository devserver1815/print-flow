import React, { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle, Clock, Package, Search, UserCheck, UserMinus, UserPlus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, Department, JobOrder, Employee } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { PageHeader } from '../../components/PageHeader';
import { getDueTiming } from '../../utils/dueTiming';
import { toNepaliDigits } from '../../locales/i18n';

const priorityRank: Record<string, number> = { urgent: 0, rush: 1, standard: 2 };
const orderSort = (a: JobOrder, b: JobOrder) => {
  const deadline = (a.deliveryDate || '9999-12-31').localeCompare(b.deliveryDate || '9999-12-31');
  if (deadline) return deadline;
  return (priorityRank[a.priority || 'standard'] ?? 2) - (priorityRank[b.priority || 'standard'] ?? 2);
};

export function ProductionMapPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<JobOrder | null>(null);
  const { data: orders = [], isLoading, isError: ordersError, error: ordersQueryError, refetch } = useQuery({ queryKey: ['orders'], queryFn: api.getOrders });
  const { data: storedDepartments = [], isError: departmentsError, error: departmentsQueryError } = useQuery({ queryKey: ['departments'], queryFn: api.getDepartments });
  const { data: employees = [] } = useQuery({ queryKey: ['employees'], queryFn: api.getEmployees });
  const departments = storedDepartments.filter(item => item.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  const refresh = () => { queryClient.invalidateQueries({ queryKey: ['orders'] }); queryClient.invalidateQueries({ queryKey: ['order'] }); };
  const takeTask = useMutation({ mutationFn: api.takeOrderOwnership, onSuccess: (order) => { refresh(); setSelected(order); } });
  const dropTask = useMutation({ mutationFn: api.dropOrderOwnership, onSuccess: (order) => { refresh(); setSelected(order); } });
  const moveTask = useMutation({ mutationFn: ({ id, departmentCode }: { id: string; departmentCode: string }) => api.moveOrderToDepartment(id, departmentCode), onSuccess: () => { refresh(); setSelected(null); } });
  const assignTask = useMutation({ mutationFn: ({ id, employeeId }: { id: string; employeeId: string }) => api.assignOrder(id, employeeId), onSuccess: (order) => { refresh(); setSelected(order); } });
  const isAdmin = user?.role === 'admin';
  const activeEmployees = (employees as Employee[]).filter((e) => e.isActive);

  const visibleOrders = useMemo(() => orders.filter(order => order.stage !== 'सम्पन्न' && `${order.orderNumber} ${order.jobTitle} ${order.customerName}`.toLowerCase().includes(search.toLowerCase())), [orders, search]);
  const ordersFor = (department: Department) => visibleOrders.filter((order: JobOrder) => order.currentDepartmentCode === department.code).sort(orderSort);

  const getOrderNextDepartment = (order: JobOrder): { code: string; nameNepali: string } | undefined => {
    if (order.customWorkflowStages && order.customWorkflowStages.length > 0) {
      const stages = [...order.customWorkflowStages].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      const currentIdx = stages.findIndex((s) => s.departmentCode === order.currentDepartmentCode);
      if (currentIdx >= 0 && currentIdx < stages.length - 1) {
        const next = stages[currentIdx + 1];
        return { code: next.departmentCode, nameNepali: next.departmentName };
      }
      return undefined;
    }
    if (order.workflowTemplate?.steps && order.workflowTemplate.steps.length > 0) {
      const steps = [...order.workflowTemplate.steps].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      const currentIdx = steps.findIndex(
        (s) => s.department?.code === order.currentDepartmentCode || departments.find((d) => d.id === s.departmentId)?.code === order.currentDepartmentCode
      );
      if (currentIdx >= 0 && currentIdx < steps.length - 1) {
        const nextStep = steps[currentIdx + 1];
        const dept = nextStep.department || departments.find((d) => d.id === nextStep.departmentId);
        if (dept) return { code: dept.code, nameNepali: dept.nameNepali };
      }
      return undefined;
    }
    const currentIdx = departments.findIndex((d) => d.code === order.currentDepartmentCode);
    if (currentIdx >= 0 && currentIdx < departments.length - 1) {
      const next = departments[currentIdx + 1];
      return { code: next.code, nameNepali: next.nameNepali };
    }
    return undefined;
  };

  const nextDepartment = selected ? getOrderNextDepartment(selected) : undefined;
  const selectedIsLastStage = selected ? !getOrderNextDepartment(selected) : false;
  // Use employee code match OR id match to detect "my task" (handles assign-via-admin vs take-own-task)
  const selectedIsAssigned = !!selected?.assignedToEmployeeId;
  const selectedAssignedToMe = selectedIsAssigned && (
    selected!.assignedToEmployeeId === user?.id ||
    selected!.assignedToEmployee?.employeeCode === user?.employeeCode
  );
  // Admin can act on any task; regular user only if they hold it
  const canActOnSelected = selectedIsAssigned && (selectedAssignedToMe || isAdmin);
  const mutationPending = takeTask.isPending || dropTask.isPending || moveTask.isPending || assignTask.isPending;

  if (ordersError || departmentsError) return <div className="border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"><strong>उत्पादन डाटा लोड हुन सकेन।</strong><p className="mt-1 text-xs">{(ordersQueryError || departmentsQueryError)?.message || 'डाटाबेस जडान जाँच्नुहोस्।'}</p><Button className="mt-3" size="sm" variant="outline" onClick={() => refetch()}>पुन: प्रयास गर्नुहोस्</Button></div>;

  return <div className="space-y-4">
    <PageHeader title="उत्पादन बोर्ड" subtitle="विभाग क्रम, प्राथमिकता र डेलिभरी मितिअनुसार काम" action={<Button variant="outline" size="sm" onClick={() => refetch()}>ताजा गर्नुहोस्</Button>} />
    <div className="flex flex-wrap items-center gap-3 border border-stone-200 bg-white px-3 py-2.5"><span className="bg-stone-900 px-2.5 py-1.5 text-xs font-bold text-white">सक्रिय {toNepaliDigits(visibleOrders.length)}</span>{departments.map(department => <span key={department.id} className="text-xs text-stone-600">{department.nameNepali}: <strong>{toNepaliDigits(ordersFor(department).length)}</strong></span>)}<label className="relative ml-auto min-w-[220px] flex-1 sm:max-w-xs"><Search className="absolute left-2.5 top-2 h-4 w-4 text-stone-400" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="अर्डर वा काम खोज्नुहोस्" className="w-full border-0 bg-transparent py-1.5 pl-8 text-xs outline-none" /></label></div>
    <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${Math.max(1, departments.length)}, minmax(250px, 1fr))` }}>
      {departments.map((department, index) => {
        const stageOrders = ordersFor(department);
        return (
          <section key={department.id} className="flex min-h-[560px] flex-col border border-stone-300" style={{ backgroundColor: department.color || '#f8fafc' }}>
            <header className="border-b-4 border-stone-900 bg-white/70 p-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-black">{toNepaliDigits(index + 1)}. {department.nameNepali}</h2>
                  <p className="text-[10px] text-stone-500">{department.code}</p>
                </div>
                <Badge variant={stageOrders.length ? 'teal' : 'slate'}>{toNepaliDigits(stageOrders.length)}</Badge>
              </div>
            </header>
            <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
              {isLoading ? (
                <p className="p-4 text-center text-xs text-stone-500">लोड हुँदैछ...</p>
              ) : stageOrders.length ? (
                stageOrders.map((order) => {
                  const nextDept = getOrderNextDepartment(order);
                  return (
                    <TaskCard
                      key={order.id}
                      order={order}
                      currentUser={user}
                      isAdmin={isAdmin}
                      employees={activeEmployees}
                      onOpen={() => setSelected(order)}
                      onTake={() => takeTask.mutate(order.id)}
                      onDrop={() => dropTask.mutate(order.id)}
                      onAdvance={() => moveTask.mutate({ id: order.id, departmentCode: nextDept ? nextDept.code : 'completed' })}
                      onAssign={(empId) => assignTask.mutate({ id: order.id, employeeId: empId })}
                      nextDeptName={nextDept?.nameNepali}
                      isLastStage={!nextDept}
                      pending={mutationPending}
                    />
                  );
                })
              ) : (
                <div className="border border-dashed border-stone-300 bg-white/80 p-6 text-center text-xs text-stone-400">यस विभागमा काम छैन</div>
              )}
            </div>
          </section>
        );
      })}
    </div>

    {/* Order Detail Modal */}
    <Modal isOpen={!!selected} onClose={() => setSelected(null)} title={selected?.orderNumber || 'अर्डर'}>
      {selected && (
        <div className="space-y-4">
          {/* Title row with optional assign icon */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-start gap-2">
                <h3 className="text-lg font-bold leading-snug">{selected.jobTitle}</h3>
                {isAdmin && (
                  <ModalAssignButton
                    orderId={selected.id}
                    assignedEmployeeId={selected.assignedToEmployeeId}
                    employees={activeEmployees}
                    pending={assignTask.isPending}
                    onAssign={(empId) => assignTask.mutate({ id: selected.id, employeeId: empId })}
                  />
                )}
              </div>
              <p className="mt-1 text-xs text-stone-500">
                {selected.customerName} · {toNepaliDigits(selected.quantity)} थान · {selected.paperType}
              </p>
            </div>
            <Badge variant="slate">{selected.stage}</Badge>
          </div>

          {/* Info row */}
          <div className="grid grid-cols-2 gap-3 border-y border-stone-200 py-3 text-xs">
            <p>
              <span className="block text-stone-500">डेलिभरी</span>
              <strong>{selected.deliveryDate ? toNepaliDigits(selected.deliveryDate) : 'तोकिएको छैन'}</strong>
            </p>
            <p>
              <span className="block text-stone-500">जिम्मेवारी</span>
              {selectedIsAssigned ? (
                <span className="inline-flex items-center gap-1 font-semibold text-teal-700">
                  <UserCheck size={11} />
                  {selected.assignedToEmployee?.nameNepali || 'तोकिएको छ'}
                </span>
              ) : (
                <strong className="text-stone-400">लिइएको छैन</strong>
              )}
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-2">
            <Link to={`/orders/${selected.id}`}>
              <Button size="sm">विस्तृत विवरण</Button>
            </Link>
            <Link to={`/order-status/${encodeURIComponent(selected.orderNumber)}`}>
              <Button size="sm" variant="outline">स्थिति पृष्ठ</Button>
            </Link>

            {/* Drop button — visible to task holder or admin if task is assigned */}
            {selectedIsAssigned && (selectedAssignedToMe || isAdmin) && (
              <Button size="sm" variant="outline" icon={<UserMinus size={14} />} disabled={mutationPending} onClick={() => dropTask.mutate(selected.id)}>
                {selectedAssignedToMe ? 'काम छोड्नुहोस्' : 'जिम्मेवारी हटाउनुहोस्'}
              </Button>
            )}

            {/* Advance/Complete — only if assigned AND (me or admin) */}
            {canActOnSelected && (
              selectedIsLastStage ? (
                <Button size="sm" variant="primary" icon={<CheckCircle size={14} />} disabled={mutationPending} onClick={() => moveTask.mutate({ id: selected.id, departmentCode: 'completed' })}>
                  काम सम्पन्न गर्नुहोस्
                </Button>
              ) : nextDepartment ? (
                <Button size="sm" variant="primary" icon={<ArrowRight size={14} />} disabled={mutationPending} onClick={() => moveTask.mutate({ id: selected.id, departmentCode: nextDepartment.code })}>
                  {nextDepartment.nameNepali} मा पठाउनुहोस्
                </Button>
              ) : null
            )}

            {/* Gate messages */}
            {!selectedIsAssigned && !isAdmin && (
              <p className="self-center text-xs text-stone-500">अर्को चरणमा पठाउन पहिले यो काम लिनुहोस्।</p>
            )}
            {!selectedIsAssigned && isAdmin && (
              <p className="self-center text-xs text-stone-500">काम अग्रसर गर्न पहिले कसैलाई जिम्मेवारी तोक्नुहोस्।</p>
            )}
            {selectedIsAssigned && !canActOnSelected && (
              <p className="self-center text-xs text-stone-500">
                {selected.assignedToEmployee?.nameNepali || 'अर्को कर्मचारी'} ले यो काम लिनुभएको छ।
              </p>
            )}
          </div>
        </div>
      )}
    </Modal>
  </div>;
}

/** Small assign icon button used in the modal next to the title */
function ModalAssignButton({ orderId, assignedEmployeeId, employees, pending, onAssign }: {
  orderId: string;
  assignedEmployeeId?: string;
  employees: Employee[];
  pending: boolean;
  onAssign: (empId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="relative shrink-0 mt-0.5" ref={ref}>
      <button
        className="rounded border border-stone-200 bg-stone-100 p-1 text-stone-500 hover:bg-stone-200 hover:text-stone-800"
        title="जिम्मेवार तोक्नुहोस्"
        onClick={() => setOpen(v => !v)}
        disabled={pending}
        type="button"
      >
        <UserPlus size={13} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 min-w-[180px] border border-stone-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-stone-100 px-2 py-1.5 text-[11px] font-semibold text-stone-500">
            <span>जिम्मेवार तोक्नुहोस्</span>
            <button onClick={() => setOpen(false)}><X size={12} /></button>
          </div>
          <div className="max-h-48 overflow-y-auto">
            {employees.map(emp => (
              <button
                key={emp.id}
                className={`w-full px-3 py-1.5 text-left text-xs hover:bg-stone-50 ${assignedEmployeeId === emp.id ? 'bg-teal-50 font-semibold text-teal-700' : ''}`}
                onClick={() => { onAssign(emp.id); setOpen(false); }}
              >
                {emp.nameNepali}
                <span className="ml-1 text-[10px] text-stone-400">({emp.employeeCode})</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function TaskCard({
  order,
  currentUser,
  isAdmin,
  employees,
  onOpen,
  onTake,
  onDrop,
  onAdvance,
  onAssign,
  nextDeptName,
  isLastStage,
  pending,
}: {
  order: JobOrder;
  currentUser?: { id: string; employeeCode: string } | null;
  isAdmin: boolean;
  employees: Employee[];
  onOpen: () => void;
  onTake: () => void;
  onDrop: () => void;
  onAdvance?: () => void;
  onAssign: (employeeId: string) => void;
  nextDeptName?: string;
  isLastStage: boolean;
  pending: boolean;
}) {
  const [assignOpen, setAssignOpen] = useState(false);
  const due = getDueTiming(order.deliveryDate);
  const picked = !!order.assignedToEmployeeId;
  // "mine" if I took it (user.id match) OR if admin assigned it to my employee record
  const pickedByMe = picked && (
    order.assignedToEmployeeId === currentUser?.id ||
    order.assignedToEmployee?.employeeCode === currentUser?.employeeCode
  );
  // Admin can drop/advance any assigned task; user only if it's theirs
  const canAct = picked && (pickedByMe || isAdmin);

  return (
    <article className="border border-stone-300 bg-white shadow-xs">
      {/* Clickable card body */}
      <div onClick={onOpen} className="cursor-pointer p-3">
        {/* Header: order number + badges + assign icon */}
        <div className="flex items-start justify-between gap-2">
          <span className="font-mono text-[11px] font-black">{order.orderNumber}</span>
          <div className="flex items-center gap-1.5">
            {order.priority === 'urgent' && <Badge variant="rose">जरुरी</Badge>}
            {order.priority === 'rush' && <Badge variant="amber">छिटो</Badge>}
            {/* Admin assign icon — stops propagation so it doesn't open modal */}
            {isAdmin && (
              <button
                className="rounded border border-stone-200 bg-stone-50 p-0.5 text-stone-400 hover:bg-teal-50 hover:text-teal-700"
                title="जिम्मेवार तोक्नुहोस्"
                onClick={(e) => { e.stopPropagation(); setAssignOpen(v => !v); }}
                disabled={pending}
                type="button"
              >
                <UserPlus size={11} />
              </button>
            )}
          </div>
        </div>

        {/* Inline assign dropdown (admin only) */}
        {isAdmin && assignOpen && (
          <div
            className="mt-1.5 border border-stone-200 bg-white shadow"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 px-2 py-1 text-[11px] text-stone-500">
              <span>जिम्मेवार तोक्नुहोस्</span>
              <button onClick={() => setAssignOpen(false)}><X size={11} /></button>
            </div>
            <div className="max-h-36 overflow-y-auto">
              {employees.map(emp => (
                <button
                  key={emp.id}
                  className={`w-full px-2 py-1 text-left text-[11px] hover:bg-stone-50 ${order.assignedToEmployeeId === emp.id ? 'bg-teal-50 font-semibold text-teal-700' : ''}`}
                  onClick={() => { onAssign(emp.id); setAssignOpen(false); }}
                >
                  {emp.nameNepali}
                </button>
              ))}
            </div>
          </div>
        )}

        <h3 className="mt-1.5 line-clamp-2 text-sm font-bold leading-5">{order.jobTitle}</h3>

        {/* Assigned-to tag — shows under title if task is held by someone */}
        {picked && (
          <span className="mt-1 inline-flex items-center gap-1 rounded bg-teal-50 px-1.5 py-0.5 text-[11px] font-semibold text-teal-700">
            <UserCheck size={11} />
            {order.assignedToEmployee?.nameNepali || 'तोकिएको छ'}
          </span>
        )}

        <div className="mt-2.5 flex items-center justify-between border-t border-stone-100 pt-2 text-[11px]">
          <span className="inline-flex items-center gap-1 text-stone-600">
            <Package size={12} />
            {toNepaliDigits(order.quantity)}
          </span>
          <span className={`inline-flex items-center gap-1 font-semibold ${due.tone}`}>
            <Clock size={12} />
            {due.label}
          </span>
        </div>
      </div>

      {/* Action footer */}
      <div className="border-t border-stone-100 px-3 pb-3 pt-2">
        {canAct ? (
          // Task is assigned and I (or admin) can act
          <div className="grid grid-cols-2 gap-1.5">
            <Button
              size="sm"
              variant="outline"
              className="w-full px-1 text-[11px]"
              icon={<UserMinus size={12} />}
              disabled={pending}
              onClick={onDrop}
              title={pickedByMe ? 'काम छोड्नुहोस्' : 'जिम्मेवारी हटाउनुहोस्'}
            >
              {pickedByMe ? 'छोड्नुहोस्' : 'हटाउनुहोस्'}
            </Button>
            <Button
              size="sm"
              variant="primary"
              className="w-full px-1 text-[11px]"
              icon={isLastStage ? <CheckCircle size={12} /> : <ArrowRight size={12} />}
              disabled={pending}
              onClick={onAdvance}
              title={isLastStage ? 'काम सम्पन्न गर्नुहोस्' : `${nextDeptName} मा लैजानुहोस्`}
            >
              {isLastStage ? 'सम्पन्न' : `${nextDeptName} मा`}
            </Button>
          </div>
        ) : picked ? (
          // Task taken by someone else, I am not admin
          <p className="flex items-center gap-1 text-[11px] text-stone-500">
            <UserCheck size={12} className="text-teal-600" />
            {order.assignedToEmployee?.nameNepali || 'अन्य'} ले लिनुभएको छ
          </p>
        ) : (
          // Task not yet taken
          <Button
            size="sm"
            variant="primary"
            className="w-full"
            icon={<UserCheck size={13} />}
            disabled={pending}
            onClick={onTake}
          >
            काम लिनुहोस्
          </Button>
        )}
      </div>
    </article>
  );
}