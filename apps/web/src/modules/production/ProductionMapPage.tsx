import React, { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle, Clock, GitBranch, Package, Search, UserCheck, UserMinus, UserPlus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, Department, JobOrder, Employee } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { PageHeader } from '../../components/PageHeader';
import { getDueTiming } from '../../utils/dueTiming';
import { toNepaliDigits } from '../../locales/i18n';
import { DispatchBillModal } from '../print-ops/DispatchBillModal';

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
  const [partialTarget, setPartialTarget] = useState<JobOrder | null>(null);
  const [partialRemarks, setPartialRemarks] = useState('');
  const [partialQuantity, setPartialQuantity] = useState('');
  const [dispatchTargetOrder, setDispatchTargetOrder] = useState<JobOrder | null>(null);
  const { data: orders = [], isLoading, isError: ordersError, error: ordersQueryError, refetch } = useQuery({ queryKey: ['orders'], queryFn: api.getOrders });
  const { data: storedDepartments = [], isError: departmentsError, error: departmentsQueryError } = useQuery({ queryKey: ['departments'], queryFn: api.getDepartments });
  const { data: employees = [] } = useQuery({ queryKey: ['employees'], queryFn: api.getEmployees });
  const departments = storedDepartments.filter(item => item.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  const refresh = () => {
    queryClient.refetchQueries({ queryKey: ['orders'], type: 'active' });
    queryClient.invalidateQueries({ queryKey: ['order'] });
  };
  const updateOrderCache = (updated: JobOrder) => {
    queryClient.setQueryData<JobOrder[]>(['orders'], current => current?.map(order => order.id === updated.id ? updated : order) || [updated]);
    queryClient.setQueryData<JobOrder>(['order', updated.id], updated);
  };
  // Only update modal state if that order is already open — don't pop the modal open from card buttons
  const updateSelectedIfOpen = (order: JobOrder) => setSelected(prev => prev?.id === order.id ? order : prev);
  const showError = (err: Error) => alert(`त्रुटि: ${err.message || 'कार्य सम्पन्न हुन सकेन।'}`);
  const takeTask = useMutation({ mutationFn: api.takeOrderOwnership, onSuccess: (order) => { updateOrderCache(order); refresh(); updateSelectedIfOpen(order); }, onError: showError });
  const dropTask = useMutation({ mutationFn: api.dropOrderOwnership, onSuccess: (order) => { updateOrderCache(order); refresh(); updateSelectedIfOpen(order); }, onError: showError });
  const moveTask = useMutation({ mutationFn: (id: string) => api.moveOrderToNextDepartment(id), onSuccess: () => { refresh(); setSelected(null); }, onError: showError });
  const assignTask = useMutation({ mutationFn: ({ id, employeeId }: { id: string; employeeId: string }) => api.assignOrder(id, employeeId), onSuccess: (order) => { updateOrderCache(order); refresh(); updateSelectedIfOpen(order); }, onError: showError });
  const partialTask = useMutation({
    mutationFn: ({ id, remarks, quantity }: { id: string; remarks: string; quantity?: number }) =>
      api.partialAdvanceOrder(id, { remarks, partialQuantity: quantity }),
    onSuccess: () => {
      refresh();
      queryClient.invalidateQueries({ queryKey: ['order-activities'] });
      setPartialTarget(null);
      setPartialRemarks('');
      setPartialQuantity('');
    },
    onError: showError,
  });
  const isAdmin = user?.role === 'admin';
  const activeEmployees = (employees as Employee[]).filter((e) => e.isActive);

  const getEmployeesForOrder = (order?: JobOrder | null): Employee[] => {
    if (!order) return [];
    const deptCode = order.currentDepartmentCode?.toLowerCase().trim();
    const targetDept = departments.find(d =>
      (deptCode && d.code?.toLowerCase().trim() === deptCode) ||
      (order.stage && (
        d.nameNepali === order.stage ||
        d.nameNepali?.toLowerCase().includes(order.stage.toLowerCase()) ||
        order.stage.toLowerCase().includes(d.nameNepali.toLowerCase())
      ))
    );

    return activeEmployees.filter(emp => {
      if (!emp.isActive) return false;
      if (targetDept && (emp.departmentId === targetDept.id || emp.department?.id === targetDept.id)) {
        return true;
      }
      if (deptCode && emp.department?.code?.toLowerCase().trim() === deptCode) {
        return true;
      }
      if (deptCode && emp.role?.toLowerCase().trim() === deptCode) {
        return true;
      }
      return false;
    });
  };

  const isOrderCompleted = (order?: JobOrder | null) => order?.status === 'completed' || order?.stage === 'सम्पन्न';
  const visibleOrders = useMemo(() => orders.filter(order => !isOrderCompleted(order) && `${order.orderNumber} ${order.jobTitle} ${order.customerName}`.toLowerCase().includes(search.toLowerCase())), [orders, search]);
  const ordersFor = (department: Department) => visibleOrders.filter((order: JobOrder) => order.currentDepartmentCode === department.code).sort(orderSort);

  const getOrderNextDepartment = (order: JobOrder): { code: string; nameNepali: string } | undefined => {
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
  const mutationPending = takeTask.isPending || dropTask.isPending || moveTask.isPending || assignTask.isPending || partialTask.isPending;
  const openPartialModal = (order: JobOrder) => {
    setSelected(null);
    setPartialTarget(order);
    setPartialRemarks('');
    setPartialQuantity('');
  };

  if (ordersError || departmentsError) return <div className="border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"><strong>उत्पादन डाटा लोड हुन सकेन।</strong><p className="mt-1 text-xs">{(ordersQueryError || departmentsQueryError)?.message || 'डाटाबेस जडान जाँच्नुहोस्।'}</p><Button className="mt-3" size="sm" variant="outline" onClick={() => refetch()}>पुन: प्रयास गर्नुहोस्</Button></div>;

  return <div className="space-y-4">
    <PageHeader title="उत्पादन बोर्ड" subtitle="विभाग क्रम, प्राथमिकता र डेलिभरी मितिअनुसार काम" action={<Button variant="outline" size="sm" onClick={() => refetch()}>ताजा गर्नुहोस्</Button>} />
    <div className="flex flex-wrap items-center gap-3 border border-stone-200 bg-white px-3 py-2.5"><span className="bg-stone-900 px-2.5 py-1.5 text-xs font-bold text-white">सक्रिय {toNepaliDigits(visibleOrders.length)}</span>{departments.map(department => <span key={department.id} className="text-xs text-stone-600">{department.nameNepali}: <strong>{toNepaliDigits(ordersFor(department).length)}</strong></span>)}<label className="relative ml-auto min-w-[220px] flex-1 sm:max-w-xs"><Search className="absolute left-2.5 top-2 h-4 w-4 text-stone-400" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="अर्डर वा काम खोज्नुहोस्" className="w-full border-0 bg-transparent py-1.5 pl-8 text-xs outline-none" /></label></div>
    <div className="overflow-x-auto pb-4 kanban-scroll">
      <div
        className="grid gap-4"
        style={{
          gridTemplateColumns: `repeat(${Math.max(1, departments.length)}, minmax(310px, 1fr))`,
          minWidth: `${Math.max(1, departments.length) * 310 + (Math.max(1, departments.length) - 1) * 16}px`,
        }}
      >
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
                        employees={getEmployeesForOrder(order)}
                        onOpen={() => setSelected(order)}
                        onTake={() => takeTask.mutate(order.id)}
                        onDrop={() => dropTask.mutate(order.id)}
                        onAdvance={() => moveTask.mutate(order.id)}
                        onPartial={() => openPartialModal(order)}
                        onDispatch={() => setDispatchTargetOrder(order)}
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
                {isAdmin && !isOrderCompleted(selected) && (
                  <ModalAssignButton
                    orderId={selected.id}
                    assignedEmployeeId={selected.assignedToEmployeeId}
                    employees={getEmployeesForOrder(selected)}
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
            {selectedIsAssigned && !isOrderCompleted(selected) && (selectedAssignedToMe || isAdmin) && (
              <Button size="sm" variant="outline" icon={<UserMinus size={14} />} disabled={mutationPending} onClick={() => dropTask.mutate(selected.id)}>
                {selectedAssignedToMe ? 'काम छोड्नुहोस्' : 'जिम्मेवारी हटाउनुहोस्'}
              </Button>
            )}

            {/* Advance/Complete — only if assigned AND (me or admin) AND not completed */}
            {canActOnSelected && !isOrderCompleted(selected) && (
              selectedIsLastStage ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={mutationPending} onClick={() => setDispatchTargetOrder(selected)}>
                    डिस्प्याच तयार गर्नुहोस्
                  </Button>
                  <Button size="sm" variant="primary" icon={<CheckCircle size={14} />} disabled={mutationPending} onClick={() => moveTask.mutate(selected.id)}>
                  काम सम्पन्न गर्नुहोस्
                  </Button>
                </div>
              ) : nextDepartment ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" icon={<GitBranch size={14} />} disabled={mutationPending} onClick={() => openPartialModal(selected)}>
                    आंशिक सम्पन्न
                  </Button>
                  <Button size="sm" variant="primary" icon={<ArrowRight size={14} />} disabled={mutationPending} onClick={() => moveTask.mutate(selected.id)}>
                    {nextDepartment.nameNepali} मा पठाउनुहोस्
                  </Button>
                </div>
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

    <Modal isOpen={!!partialTarget} onClose={() => !partialTask.isPending && setPartialTarget(null)} title="आंशिक सम्पन्न">
      {partialTarget && (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            partialTask.mutate({
              id: partialTarget.id,
              remarks: partialRemarks.trim(),
              quantity: partialQuantity === '' ? undefined : Number(partialQuantity),
            });
          }}
        >
          <div className="border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <strong>{partialTarget.orderNumber}</strong> को आंशिक परिमाण अर्को उत्पादन चरणमा छुट्टै ब्याचका रूपमा पठाइनेछ।
          </div>
          <label className="block text-xs font-semibold text-stone-700">
            अगाडि पठाइने परिमाण (वैकल्पिक)
            <input
              type="number"
              min={1}
              max={partialTarget.quantity}
              step={1}
              value={partialQuantity}
              onChange={(event) => setPartialQuantity(event.target.value)}
              className="mt-1 h-9 w-full border border-stone-300 bg-white px-3 text-sm outline-none focus:border-stone-700"
              placeholder={`अधिकतम ${partialTarget.quantity}`}
            />
          </label>
          <label className="block text-xs font-semibold text-stone-700">
            टिप्पणी <span className="text-rose-600">*</span>
            <textarea
              required
              rows={4}
              value={partialRemarks}
              onChange={(event) => setPartialRemarks(event.target.value)}
              className="mt-1 w-full resize-y border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-stone-700"
              placeholder="कुन भाग तयार भयो र किन अगाडि पठाइँदैछ लेख्नुहोस्"
            />
          </label>
          <div className="flex justify-end gap-2 border-t border-stone-200 pt-4">
            <Button type="button" size="sm" variant="outline" disabled={partialTask.isPending} onClick={() => setPartialTarget(null)}>
              रद्द गर्नुहोस्
            </Button>
            <Button type="submit" size="sm" variant="primary" icon={<GitBranch size={14} />} disabled={partialTask.isPending || !partialRemarks.trim()}>
              {partialTask.isPending ? 'पठाउँदैछ...' : 'आंशिक ब्याच पठाउनुहोस्'}
            </Button>
          </div>
        </form>
      )}
    </Modal>

    {dispatchTargetOrder && (
      <DispatchBillModal
        order={dispatchTargetOrder}
        onClose={() => setDispatchTargetOrder(null)}
        onSaved={() => {
          refresh();
          queryClient.invalidateQueries({ queryKey: ['order-activities'] });
        }}
      />
    )}
  </div>;
}

/** Small assign icon button used in the modal next to the title */
function ModalAssignButton({ orderId, assignedEmployeeId, employees, pending, onAssign }: {
  orderId: string;
  assignedEmployeeId?: string | null;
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
        <>
          <div
            className="fixed inset-0 z-40 cursor-default"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
          />
          <div className="absolute left-0 top-full z-50 mt-1 min-w-[200px] border border-stone-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-stone-100 px-2 py-1.5 text-[11px] font-semibold text-stone-500">
              <span>जिम्मेवार तोक्नुहोस्</span>
              <button onClick={() => setOpen(false)}><X size={12} /></button>
            </div>
            <div className="max-h-48 overflow-y-auto">
              {employees.length === 0 ? (
                <div className="p-3 text-center text-xs text-stone-400">यस विभागमा कुनै कर्मचारी छैन</div>
              ) : (
                employees.map(emp => (
                  <button
                    key={emp.id}
                    className={`w-full px-3 py-1.5 text-left text-xs hover:bg-stone-50 ${assignedEmployeeId === emp.id ? 'bg-teal-50 font-semibold text-teal-700' : ''}`}
                    onClick={() => { onAssign(emp.id); setOpen(false); }}
                  >
                    {emp.nameNepali}
                    <span className="ml-1 text-[10px] text-stone-400">({emp.employeeCode})</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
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
  onPartial,
  onDispatch,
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
  onPartial: () => void;
  onDispatch: () => void;
  onAssign: (employeeId: string) => void;
  nextDeptName?: string;
  isLastStage: boolean;
  pending: boolean;
}) {
  const [assignOpen, setAssignOpen] = useState(false);
  const due = getDueTiming(order.deliveryDate);
  const isCompleted = order.status === 'completed' || order.stage === 'सम्पन्न';
  const picked = !!order.assignedToEmployeeId;
  // "mine" if I took it (user.id match) OR if admin assigned it to my employee record
  const pickedByMe = picked && (
    order.assignedToEmployeeId === currentUser?.id ||
    order.assignedToEmployee?.employeeCode === currentUser?.employeeCode
  );
  // Admin can drop/advance any assigned task; user only if it's theirs
  const canAct = picked && (pickedByMe || isAdmin);

  return (
    <article className="relative border border-stone-300 bg-white shadow-xs">
      {/* Clickable card body */}
      <div onClick={onOpen} className="cursor-pointer p-3">
        {/* Row 1: Order Name with assigned user tag (left) & Order number with badges + assign icon (right) */}
        <div className="flex items-start justify-between gap-1.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-sm font-bold leading-snug text-stone-900 break-words">
                {order.jobTitle}
              </h3>
              {picked && (
                <span className="inline-flex items-center gap-0.5 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-700 border border-teal-200 whitespace-nowrap">
                  <UserCheck size={10} className="shrink-0 text-teal-600" />
                  <span>{order.assignedToEmployee?.nameNepali || 'तोकिएको'}</span>
                </span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <span className="font-mono text-[10px] font-black text-stone-600 bg-stone-100 border border-stone-200 px-1 py-0.5">
              {order.orderNumber}
            </span>
            {order.isPartial && <Badge variant="teal" className="text-[9px] px-1 py-0">आंशिक</Badge>}
            {order.priority === 'urgent' && <Badge variant="rose" className="text-[9px] px-1 py-0">जरुरी</Badge>}
            {order.priority === 'rush' && <Badge variant="amber" className="text-[9px] px-1 py-0">छिटो</Badge>}
            {/* Admin assign icon — stops propagation so it doesn't open modal */}
            {isAdmin && !isCompleted && (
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

        {/* Floating assign dropdown overlay (admin only) — does NOT extend container */}
        {isAdmin && assignOpen && (
          <>
            <div
              className="fixed inset-0 z-20 cursor-default"
              onClick={(e) => {
                e.stopPropagation();
                setAssignOpen(false);
              }}
            />
            <div
              className="absolute left-2 right-2 top-11 z-30 rounded border border-stone-300 bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50 px-2.5 py-1.5 text-[11px] font-semibold text-stone-700">
                <span>जिम्मेवार तोक्नुहोस्</span>
                <button
                  type="button"
                  onClick={() => setAssignOpen(false)}
                  className="rounded p-0.5 text-stone-400 hover:bg-stone-200 hover:text-stone-700"
                >
                  <X size={12} />
                </button>
              </div>
              <div className="max-h-44 overflow-y-auto py-0.5">
                {employees.length === 0 ? (
                  <div className="p-3 text-center text-[11px] text-stone-400">यस विभागमा कुनै कर्मचारी छैन</div>
                ) : (
                  employees.map(emp => (
                    <button
                      key={emp.id}
                      type="button"
                      className={`w-full px-2.5 py-1.5 text-left text-[11px] transition-colors hover:bg-stone-50 ${
                        order.assignedToEmployeeId === emp.id
                          ? 'bg-teal-50 font-bold text-teal-700'
                          : 'text-stone-700'
                      }`}
                      onClick={() => {
                        onAssign(emp.id);
                        setAssignOpen(false);
                      }}
                    >
                      {emp.nameNepali}
                      <span className="ml-1 text-[10px] text-stone-400">({emp.employeeCode})</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </>
        )}

        {/* Partial batch link (if partial order) */}
        {order.isPartial && order.parentOrderId && (
          <div className="mt-1">
            <Link
              to={`/orders/${order.parentOrderId}`}
              onClick={(event: React.MouseEvent<HTMLAnchorElement>) => event.stopPropagation()}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 underline underline-offset-2"
            >
              <GitBranch size={11} /> मूल अर्डर हेर्नुहोस्
            </Link>
          </div>
        )}

        {/* Row 2: Customer / User & Quantity (left) & Date remaining (right) */}
        <div className="mt-2.5 flex items-center justify-between border-t border-stone-100 pt-2 text-[11px]">
          <div className="flex min-w-0 items-center gap-1.5 text-stone-600">
            <span className="truncate font-medium text-stone-800 max-w-[120px]" title={order.customerName}>
              {order.customerName || 'ग्राहक'}
            </span>
            <span className="text-stone-300">·</span>
            <span className="inline-flex items-center gap-0.5 shrink-0 text-stone-500">
              <Package size={11} className="text-stone-400" />
              {toNepaliDigits(order.quantity)}
            </span>
          </div>
          <span className={`inline-flex items-center gap-1 font-semibold shrink-0 ${due.tone}`}>
            <Clock size={11} />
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
            {isLastStage && (
              <Button
                size="sm"
                variant="outline"
                className={`w-full px-1 text-[10px] ${isCompleted ? 'opacity-40 cursor-not-allowed' : ''}`}
                disabled={isCompleted || pending}
                title={isCompleted ? 'अर्डर सम्पन्न भइसकेको छ' : 'डिस्प्याच तयार गर्नुहोस्'}
                onClick={() => {
                  if (!isCompleted) onDispatch();
                }}
              >
                डिस्प्याच
              </Button>
            )}
            {!isLastStage && (
              <Button
                size="sm"
                variant="outline"
                className={`w-full px-1 text-[10px] ${isCompleted ? 'opacity-40 cursor-not-allowed' : ''}`}
                icon={<GitBranch size={12} />}
                disabled={isCompleted || pending}
                onClick={onPartial}
              >
                आंशिक
              </Button>
            )}
            <Button
              size="sm"
              variant="primary"
              className={`col-span-2 min-h-8 w-full px-2 text-[11px] [&>span:last-child]:whitespace-normal [&>span:last-child]:text-center [&>span:last-child]:leading-tight ${isCompleted ? 'opacity-40 cursor-not-allowed' : ''}`}
              icon={isLastStage ? <CheckCircle size={12} /> : <ArrowRight size={12} />}
              disabled={isCompleted || pending}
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
            variant={isCompleted ? 'outline' : 'primary'}
            className={isCompleted ? 'w-full opacity-40 cursor-not-allowed' : 'w-full'}
            icon={<UserCheck size={13} />}
            disabled={isCompleted || pending}
            title={isCompleted ? 'अर्डर सम्पन्न भइसकेको छ' : undefined}
            onClick={() => {
              if (!isCompleted) onTake();
            }}
          >
            काम लिनुहोस्
          </Button>
        )}
      </div>
    </article>
  );
}
