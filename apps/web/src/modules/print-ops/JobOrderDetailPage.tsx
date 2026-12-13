import React, { useState, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileDown,
  FileText,
  Package,
  UserCheck,
  UserMinus,
  Activity,
  Truck,
  ChevronDown,
  X,
} from 'lucide-react';
import { api, DispatchOrder } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { PageHeader } from '../../components/PageHeader';
import { toNepaliDigits } from '../../locales/i18n';
import { ADToBS } from 'bikram-sambat-js';
import { OrderVoucherModal } from './OrderVoucherModal';
import { DispatchBillModal } from './DispatchBillModal';

const stageLabels = ['नयाँ', 'डिजाइन', 'प्लेट', 'छपाई', 'फिनिसिङ', 'सम्पन्न'];

const formatNepaliDateTime = (dateStr?: string | Date | null): string => {
  if (!dateStr) return '';
  try {
    const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
    if (isNaN(d.getTime())) return toNepaliDigits(String(dateStr));
    const isoDateOnly = d.toISOString().split('T')[0];
    const bsDate = ADToBS(isoDateOnly);
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const seconds = String(d.getSeconds()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const timeStr = `${String(hours).padStart(2, '0')}:${minutes}:${seconds} ${ampm}`;
    return `${toNepaliDigits(bsDate)}, ${toNepaliDigits(timeStr)}`;
  } catch {
    return toNepaliDigits(String(dateStr));
  }
};

export function JobOrderDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { user, hasPermission } = useAuth();
  const [copied, setCopied] = useState(false);
  const [billMenuOpen, setBillMenuOpen] = useState(false);
  const [note, setNote] = useState('');
  const [isVoucherOpen, setIsVoucherOpen] = useState(false);
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  const [viewingDispatch, setViewingDispatch] = useState<DispatchOrder | null>(null);
  const [autoDownloadDispatch, setAutoDownloadDispatch] = useState(false);

  const { data: dispatches = [], refetch: refetchDispatches } = useQuery({
    queryKey: ['order-dispatches', id],
    queryFn: () => api.getOrderDispatches(id),
    enabled: Boolean(id),
  });

  const { data: order, isLoading, error } = useQuery({
    queryKey: ['order', id],
    queryFn: () => api.getOrderById(id),
    enabled: Boolean(id),
  });

  const { data: orderBillStatus } = useQuery({
    queryKey: ['order-bill-status', id],
    queryFn: () => api.getOrderBillStatus(id),
    enabled: Boolean(id),
  });

  const updateBillStatus = useMutation({
    mutationFn: (billStatus: 'added' | 'not_added') => api.updateOrderBillStatus(id, billStatus),
    onSuccess: (updatedStatus) => {
      queryClient.setQueryData(['order-bill-status', id], updatedStatus);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });

  const { data: activities = [] } = useQuery({
    queryKey: ['order-activities', id],
    queryFn: () => api.getOrderActivities(id),
    enabled: Boolean(id),
  });

  const { data: workflowTemplates = [] } = useQuery({
    queryKey: ['workflow-templates'],
    queryFn: api.getWorkflowTemplates,
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: api.getDepartments,
  });

  const addNote = useMutation({
    mutationFn: () => api.addOrderNote(id, note),
    onSuccess: () => {
      setNote('');
      queryClient.invalidateQueries({ queryKey: ['order-activities', id] });
    },
  });

  const takeTask = useMutation({
    mutationFn: () => api.takeOrderOwnership(order!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      queryClient.invalidateQueries({ queryKey: ['order-activities', id] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });

  const dropTask = useMutation({
    mutationFn: () => api.dropOrderOwnership(order!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      queryClient.invalidateQueries({ queryKey: ['order-activities', id] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });

  const effectiveStages = useMemo<Array<{ code: string; name: string }>>(() => {
    if (!order) return stageLabels.map((name) => ({ code: name, name }));

    // 1. Check direct workflow template on order or match by workflowTemplateId
    const template = order.workflowTemplate || workflowTemplates.find((t) => t.id === order.workflowTemplateId);
    if (template?.steps && template.steps.length > 0) {
      const sorted = [...template.steps].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      return sorted.map((step) => {
        const dept = step.department || departments.find((d) => d.id === step.departmentId);
        return {
          code: dept?.code || step.departmentId,
          name: dept?.nameNepali || 'विभाग',
        };
      });
    }

    // 2. Custom workflow stages on order
    if (order.customWorkflowStages && order.customWorkflowStages.length > 0) {
      return [...order.customWorkflowStages]
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
        .map((stage) => ({ code: stage.departmentCode, name: stage.departmentName }));
    }

    // 3. Fallback matching template type
    const isItem = order.extraProductionDetails?.templateType === 'product-order'
      || order.paperType === 'सामान / स्टोर आपूर्ति'
      || order.orderNumber?.startsWith('PRD');
    const fallbackTpl = workflowTemplates.find((t) => isItem ? t.code === 'item_order' : (t.isDefault || t.code === 'general_print'));
    if (fallbackTpl?.steps && fallbackTpl.steps.length > 0) {
      const sorted = [...fallbackTpl.steps].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      return sorted.map((step) => {
        const dept = step.department || departments.find((d) => d.id === step.departmentId);
        return {
          code: dept?.code || step.departmentId,
          name: dept?.nameNepali || 'विभाग',
        };
      });
    }

    return stageLabels.map((name) => ({ code: name, name }));
  }, [order, workflowTemplates, departments]);

  const currentIdx = order?.status === 'completed'
    ? effectiveStages.length - 1
    : effectiveStages.findIndex((stage) => stage.code === order?.currentDepartmentCode || stage.name === order?.stage);
  const nextStage = currentIdx >= 0 && currentIdx < effectiveStages.length - 1 ? effectiveStages[currentIdx + 1] : null;

  const advanceStage = useMutation({
    mutationFn: () => api.moveOrderToNextDepartment(order!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      queryClient.invalidateQueries({ queryKey: ['order-activities', id] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });

  const isAssignedToMe = !!user?.id && order?.assignedToEmployeeId === user.id;
  const isAssigned = !!order?.assignedToEmployeeId;
  const isAdmin = user?.role === 'admin';

  const shareUrl =
    order && typeof window !== 'undefined'
      ? `${window.location.origin}/public/order-status/${encodeURIComponent(order.orderNumber)}`
      : '';

  const copyShare = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  if (isLoading) return <div className="p-8 text-sm text-stone-500">अर्डर विवरण लोड हुँदैछ...</div>;
  if (error || !order) return <div className="p-8"><Card className="p-6">अर्डर फेला परेन।</Card></div>;
  const details = order.extraProductionDetails || {};
  const isItemOrder =
    details.templateType === 'product-order' ||
    order.paperType === 'सामान / स्टोर आपूर्ति' ||
    order.orderNumber?.startsWith('PRD');
  const isCompleted = order.status === 'completed' || order.stage === 'सम्पन्न';
  const billAdded = orderBillStatus?.status === 'added';

  return (
    <div className="space-y-5 print:space-y-3">
      <div className="print:hidden">
        <Link
          to="/orders"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900 transition-colors"
        >
          <ArrowLeft size={14} />
          <span>सबै जब अर्डरहरूमा फर्कनुहोस्</span>
        </Link>
      </div>

      <PageHeader
        title="जब अर्डर विस्तृत विवरण"
        subtitle="अर्डरको प्राविधिक विवरण, उत्पादन चरण, कार्य जिम्मेवारी तथा सामग्री ट्र्याकिङ"
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px] xl:grid-cols-[minmax(0,1fr)_350px]">
        <div className="space-y-5">
          {/* ── Status card — in left section ── */}
          <section className="border border-stone-200 bg-white shadow-xs print:border-stone-300">
            {/* Top row: order identity + current stage chip */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-bold text-stone-500">{order.orderNumber}</span>
                  {order.isPartial && <Badge variant="teal">आंशिक ब्याच</Badge>}
                  <Badge variant={order.priority === 'urgent' ? 'rose' : order.priority === 'rush' ? 'amber' : 'slate'}>
                    {order.priority || 'standard'}
                  </Badge>
                </div>
                {order.isPartial && order.parentOrderId && (
                  <Link to={`/orders/${order.parentOrderId}`} className="mt-1 inline-flex items-center text-xs font-semibold text-indigo-700 underline underline-offset-2">
                    मूल अर्डर हेर्नुहोस्
                  </Link>
                )}
                <h1 className="mt-1.5 text-xl font-black text-stone-900 sm:text-2xl">{order.jobTitle}</h1>
                <div className="mt-2 flex flex-wrap gap-4 text-xs text-stone-500">
                  <span className="inline-flex items-center gap-1"><Package size={13} /> {toNepaliDigits(order.quantity)} थान</span>
                  <span className="inline-flex items-center gap-1"><FileText size={13} /> {isItemOrder ? 'सामान अर्डर' : order.paperType}</span>
                  <span className="inline-flex items-center gap-1"><Calendar size={13} /> {order.deliveryDate ? toNepaliDigits(order.deliveryDate) : 'मिति छैन'}</span>
                </div>
              </div>
              {/* Current stage highlight — only critical info */}
              <div className="flex flex-col items-end gap-1 text-right">
                <span className="text-[10px] uppercase tracking-wider text-stone-400">हालको चरण</span>
                <span className="rounded bg-teal-50 px-3 py-1 text-base font-black text-teal-700 border border-teal-200">{order.stage}</span>
                <span className="text-[11px] text-stone-500">
                  {order.assignedToEmployee?.nameNepali || order.assignedToName
                    ? <span className="font-semibold text-stone-700">{order.assignedToEmployee?.nameNepali || order.assignedToName} <span className="font-normal text-stone-400">जिम्मेवार</span></span>
                    : <span className="text-stone-400">जिम्मेवारी लिइएको छैन</span>}
                </span>
              </div>
            </div>

            {/* Workflow progress strip */}
            <div
              className="grid gap-0 border-b border-stone-100 px-5 py-3 text-[11px]"
              style={{ gridTemplateColumns: `repeat(${Math.max(1, effectiveStages.length)}, minmax(0, 1fr))` }}
            >
              {effectiveStages.map((stage, index) => (
                <div
                  key={stage.code + index}
                  className={`flex items-center gap-1 truncate ${
                    index < currentIdx
                      ? 'font-semibold text-teal-600'
                      : index === currentIdx
                      ? 'font-black text-stone-900'
                      : 'text-stone-400'
                  }`}
                >
                  <span className={`shrink-0 text-base leading-none ${index === currentIdx ? 'text-teal-600' : ''}`}>
                    {index < currentIdx ? '●' : index === currentIdx ? '◉' : '○'}
                  </span>
                  <span className="truncate">{stage.name}</span>
                </div>
              ))}
            </div>

            {/* Action buttons row */}
            <div className="flex flex-wrap items-center gap-2 px-5 py-3">
              {/* Download */}
              <Button size="sm" variant="outline" icon={<FileDown size={14} />} onClick={() => setIsVoucherOpen(true)}>
                डाउनलोड
              </Button>

              {/* Status chain */}
              <Link to={`/order-status/${encodeURIComponent(order.orderNumber)}`}>
                <Button size="sm" variant="outline" icon={<Activity size={14} />}>
                  स्थिति चेन
                </Button>
              </Link>

              {/* Edit */}
              {isCompleted ? (
                <Button
                  size="sm"
                  variant="outline"
                  icon={<FileText size={14} />}
                  disabled
                  className="opacity-40 cursor-not-allowed"
                  title="सम्पन्न भएको अर्डर सम्पादन गर्न सकिँदैन"
                >
                  सम्पादन
                </Button>
              ) : (
                <Link to={`/orders/${order.id}/edit`}>
                  <Button size="sm" variant="outline" icon={<FileText size={14} />}>
                    सम्पादन
                  </Button>
                </Link>
              )}

              {/* Task: take / drop */}
              {!isAssigned ? (
                <Button
                  size="sm"
                  variant={isCompleted ? 'outline' : 'primary'}
                  icon={<UserCheck size={14} />}
                  disabled={isCompleted || takeTask.isPending}
                  className={isCompleted ? 'opacity-40 cursor-not-allowed' : ''}
                  title={isCompleted ? 'अर्डर सम्पन्न भइसकेको छ' : 'कामको जिम्मेवारी लिनुहोस्'}
                  onClick={() => {
                    if (!isCompleted) takeTask.mutate();
                  }}
                >
                  {takeTask.isPending ? 'लिँदैछ...' : 'काम लिनुहोस्'}
                </Button>
              ) : isAssignedToMe || isAdmin ? (
                <>
                  {/* Advance / Complete */}
                  {nextStage ? (
                    <Button
                      size="sm"
                      variant="primary"
                      icon={<ArrowRight size={14} />}
                      disabled={isCompleted || advanceStage.isPending}
                      className={isCompleted ? 'opacity-40 cursor-not-allowed' : ''}
                      onClick={() => advanceStage.mutate()}
                    >
                      {advanceStage.isPending ? 'अघि बढाइँदैछ...' : `'${nextStage.name}' मा लैजानुहोस्`}
                    </Button>
                  ) : order.stage !== 'सम्पन्न' ? (
                    <Button
                      size="sm"
                      variant="primary"
                      icon={<CheckCircle2 size={14} />}
                      disabled={isCompleted || advanceStage.isPending}
                      className={isCompleted ? 'opacity-40 cursor-not-allowed' : ''}
                      onClick={() => advanceStage.mutate()}
                    >
                      {advanceStage.isPending ? 'सम्पन्न गर्दैछ...' : 'काम सम्पन्न गर्नुहोस्'}
                    </Button>
                  ) : (
                    <span className="flex items-center gap-1 text-xs font-semibold text-teal-700">
                      <CheckCircle2 size={14} /> अर्डर सम्पन्न
                    </span>
                  )}
                  {/* Drop task */}
                  {!isCompleted && (
                    <Button
                      size="sm"
                      variant="outline"
                      icon={<UserMinus size={14} />}
                      disabled={dropTask.isPending}
                      onClick={() => dropTask.mutate()}
                    >
                      {dropTask.isPending ? 'छोडिँदैछ...' : 'काम छोड्नुहोस्'}
                    </Button>
                  )}
                </>
              ) : (
                <span className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1">
                  <UserCheck size={13} />
                  <strong>{order.assignedToEmployee?.nameNepali || 'अन्य'}</strong> ले लिनुभएको छ
                </span>
              )}

              {/* Generate dispatch — only active if order is in delivery stage and NOT completed */}
              {(() => {
                const inDelivery = order.currentDepartmentCode === 'delivery' ||
                  order.stage === 'डेलिभरी' ||
                  order.currentDepartmentCode?.toLowerCase().includes('deliver');
                const canDispatch = inDelivery && !isCompleted;
                return (
                  <Button
                    size="sm"
                    variant="outline"
                    icon={<Truck size={14} />}
                    disabled={!canDispatch}
                    title={isCompleted ? 'अर्डर सम्पन्न भइसकेको छ (डिस्प्याच बन्द)' : !inDelivery ? 'डेलिभरी चरणमा पुगेपछि मात्र उपलब्ध' : 'डिस्प्याच बिल तयार गर्नुहोस्'}
                    onClick={() => {
                      if (canDispatch) {
                        setViewingDispatch(null);
                        setAutoDownloadDispatch(false);
                        setDispatchModalOpen(true);
                      }
                    }}
                    className={!canDispatch ? 'opacity-40 cursor-not-allowed' : 'border-teal-300 text-teal-800 bg-teal-50/50 hover:bg-teal-100'}
                  >
                    डिस्प्याच तयार
                  </Button>
                );
              })()}
            </div>

            {/* Per-order bill attachment and persisted status */}
            <div className="grid gap-4 rounded-xl border border-stone-200 bg-white px-5 py-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="flex min-w-0 flex-wrap items-center gap-4">
                <span className="text-base font-semibold text-stone-800">बिल (Bill)</span>
                <div className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={billMenuOpen}
                    onClick={() => setBillMenuOpen((open) => !open)}
                    className="inline-flex h-10 min-w-32 items-center justify-between gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 text-sm font-semibold text-sky-600 shadow-sm transition-colors hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    View
                    <ChevronDown size={16} className={`transition-transform ${billMenuOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {billMenuOpen && (
                    <div role="menu" className="absolute left-0 top-full z-30 mt-1.5 w-56 rounded-xl border border-stone-200 bg-white p-2 shadow-lg">
                      <button type="button" role="menuitemradio" aria-checked={billAdded} disabled={!hasPermission('accounting.invoice.create') || updateBillStatus.isPending} onClick={() => { setBillMenuOpen(false); updateBillStatus.mutate('added'); }} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${billAdded ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100' : 'text-stone-700 hover:bg-stone-50'}`}>
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                          <Check size={16} strokeWidth={3} />
                        </span>
                        <span>Added Bill</span>
                        {billAdded && <span className="ml-auto text-base font-bold text-emerald-700">✓</span>}
                      </button>
                      <button type="button" role="menuitemradio" aria-checked={!billAdded} disabled={!hasPermission('accounting.invoice.create') || updateBillStatus.isPending} onClick={() => { setBillMenuOpen(false); updateBillStatus.mutate('not_added'); }} className={`mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${!billAdded ? 'bg-rose-50 text-rose-800 hover:bg-rose-100' : 'text-stone-700 hover:bg-stone-50'}`}>
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white">
                          <X size={16} strokeWidth={3} />
                        </span>
                        <span>Not Added</span>
                        {!billAdded && <span className="ml-auto text-base font-bold text-rose-700">✕</span>}
                      </button>
                      {updateBillStatus.isPending && <p className="px-3 pt-2 text-[11px] text-stone-500">स्थिति सुरक्षित हुँदैछ...</p>}
                      {updateBillStatus.isError && <p role="alert" className="px-3 pt-2 text-[11px] text-rose-700">{updateBillStatus.error.message || 'स्थिति सुरक्षित गर्न सकिएन।'}</p>}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3 sm:justify-end" aria-live="polite">
                <span className="text-base font-medium text-stone-700">स्थिति (Status):</span>
                {billAdded ? (
                  <span className="inline-flex items-center gap-2.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-700" title="बिल संलग्न छ">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                      <Check size={14} strokeWidth={3} />
                    </span>
                    Added
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-700" title="बिल संलग्न छैन">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white">
                      <X size={14} strokeWidth={3} />
                    </span>
                    Not Added
                  </span>
                )}
              </div>
            </div>
          </section>

          <div className="grid gap-5 md:grid-cols-2">
            <Card title="उत्पादन विवरण" subtitle="काम सुरु गर्न आवश्यक विवरण" className="p-5">
              <div className="space-y-3 text-sm">
                <Detail label="अर्डर प्रकार" value={isItemOrder ? 'सामान अर्डर' : 'प्रिन्ट अर्डर'} />
                <Detail
                  label="मेसिन"
                  value={getMachineText(details.machine || details.selectedMachine || details.machineName)}
                />
                <Detail label="फिनिसिङ" value={getFinishingText(details.finishing)} />
                <Detail
                  label="निर्देशन"
                  value={details.specialInstructions || details.designInstructions || order.notes || 'तोकिएको छैन'}
                />
              </div>
            </Card>
            <Card title="ग्राहक र डेलिभरी" subtitle="सम्पर्क तथा बुझाउने विवरण" className="p-5">
              <div className="space-y-3 text-sm">
                <Detail label="ग्राहक" value={order.customerName} />
                <Detail
                  label="फोन"
                  value={order.phone || order.customer?.mobile || 'तोकिएको छैन'}
                />
                <Detail label="ठेगाना" value={order.customer?.address || 'तोकिएको छैन'} />
                <Detail label="डेलिभरी मिति" value={order.deliveryDate || 'तोकिएको छैन'} />
              </div>
            </Card>
          </div>
          <Card title="उत्पादन सामग्री" subtitle="अर्डरको काम र प्राविधिक विवरण" className="p-5">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-stone-300 text-stone-500">
                  <tr>
                    <th className="p-2">विवरण</th>
                    <th className="p-2">{isItemOrder ? 'स्रोत' : 'कागज / GSM'}</th>
                    <th className="p-2">परिमाण</th>
                  </tr>
                </thead>
                <tbody>
                  {(order.productionItems?.length
                    ? order.productionItems
                    : [{ description: order.jobTitle, paper: order.paperType, quantity: order.quantity }]
                  ).map((item: any, index: number) => (
                    <tr key={index} className="border-b border-stone-100">
                      <td className="p-2 font-medium">{item.description || item.title || order.jobTitle}</td>
                      <td className="p-2">
                        {isItemOrder
                          ? (item.source === 'khareed' ? 'खरिद' : item.source === 'store' ? 'स्टोर' : (item.source || 'स्टोर'))
                          : (item.paper || item.paperQuality || order.paperType)}
                      </td>
                      <td className="p-2">{toNepaliDigits(item.quantity || order.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Dispatch History Card */}
          <Card
            title="डिस्प्याच इतिहास (Dispatch History)"
            subtitle="यस अर्डरका लागि जारी गरिएका चलानी बिलहरू"
            className="p-5"
            action={
              !isCompleted && (order.currentDepartmentCode === 'delivery' ||
                order.stage === 'डेलिभरी' ||
                order.currentDepartmentCode?.toLowerCase().includes('deliver')) ? (
                <Button
                  size="sm"
                  variant="outline"
                  icon={<Truck size={13} />}
                  onClick={() => {
                    setViewingDispatch(null);
                    setAutoDownloadDispatch(false);
                    setDispatchModalOpen(true);
                  }}
                >
                  नयाँ चलानी
                </Button>
              ) : undefined
            }
          >
            {dispatches.length === 0 ? (
              <p className="text-xs text-stone-400 py-3 text-center">
                यस अर्डरमा हालसम्म कुनै चलानी बिल जारी गरिएको छैन।
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-stone-300 bg-stone-50 text-stone-600 font-bold">
                    <tr>
                      <th className="p-2.5">चलानी नं.</th>
                      <th className="p-2.5">मिति</th>
                      <th className="p-2.5">जम्मा परिमाण</th>
                      <th className="p-2.5">गाडी / ढुवानी</th>
                      <th className="p-2.5">तयार गर्ने</th>
                      <th className="p-2.5 text-right">कार्य</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {dispatches.map((disp) => {
                      const isPartialDispatch = Boolean(
                        (disp.order && disp.order.isPartial) ||
                        (disp.orderId && disp.orderId !== order.id) ||
                        (disp.order?.orderNumber && disp.order.orderNumber !== order.orderNumber)
                      );
                      const partialOrderNumber = disp.order?.orderNumber;

                      return (
                        <tr key={disp.id} className="hover:bg-stone-50 transition-colors">
                          <td className="p-2.5">
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setViewingDispatch(disp);
                                    setAutoDownloadDispatch(false);
                                    setDispatchModalOpen(true);
                                  }}
                                  className="hover:underline cursor-pointer text-left font-mono font-bold text-teal-700"
                                  title="चलानी बिल हेर्नुहोस्"
                                >
                                  {toNepaliDigits(disp.dispatchNumber)}
                                </button>
                                {isPartialDispatch && (
                                  <Badge variant="teal" className="text-[10px] px-1.5 py-0">
                                    आंशिक चलानी
                                  </Badge>
                                )}
                              </div>
                              {isPartialDispatch && partialOrderNumber && partialOrderNumber !== order.orderNumber && (
                                <span className="text-[10px] text-stone-500 font-mono">
                                  आंशिक अर्डर:{' '}
                                  <Link
                                    to={`/orders/${disp.orderId}`}
                                    className="font-bold text-indigo-600 hover:underline"
                                    title="आंशिक ब्याच अर्डर हेर्नुहोस्"
                                  >
                                    {partialOrderNumber}
                                  </Link>
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-2.5 font-mono">{toNepaliDigits(disp.dispatchDate)}</td>
                        <td className="p-2.5 font-mono font-bold">
                          {toNepaliDigits(disp.totalQuantity)} थान
                        </td>
                        <td className="p-2.5">
                          {disp.vehicleNumber || disp.transportMode || '—'}
                          {disp.driverName ? ` (${disp.driverName})` : ''}
                        </td>
                        <td className="p-2.5 font-medium">{disp.createdByName}</td>
                        <td className="p-2.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              className="px-2 py-0.5 text-[11px]"
                              onClick={() => {
                                setViewingDispatch(disp);
                                setAutoDownloadDispatch(false);
                                setDispatchModalOpen(true);
                              }}
                            >
                              बिल हेर्नुहोस्
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              icon={<FileDown size={12} />}
                              className="px-2 py-0.5 text-[11px]"
                              onClick={() => {
                                setViewingDispatch(disp);
                                setAutoDownloadDispatch(true);
                                setDispatchModalOpen(true);
                              }}
                            >
                              डाउनलोड
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <aside className="space-y-5 print:hidden">
          {/* 1. उत्पादन गतिविधि (कमेन्ट चेन माथि - Comment Chain at Top) */}
          <Card title="उत्पादन गतिविधि" subtitle="टोली टिप्पणी तथा कार्य लग" className="p-5">
            <div className="mb-4 space-y-2">
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="टोली टिप्पणी लेख्नुहोस्..."
                className="min-h-20 w-full border border-stone-300 p-2.5 text-xs outline-none focus:border-stone-900 bg-stone-50/50 focus:bg-white transition-colors rounded-none"
              />
              <Button
                size="sm"
                variant="primary"
                disabled={!note.trim() || addNote.isPending}
                onClick={() => addNote.mutate()}
              >
                {addNote.isPending ? 'सुरक्षित गरिँदैछ...' : 'टिप्पणी सुरक्षित गर्नुहोस्'}
              </Button>
            </div>
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {activities.length === 0 ? (
                <p className="text-xs text-stone-400 py-2">अहिलेसम्म कुनै गतिविधि रेकर्ड भएको छैन।</p>
              ) : (
                [...activities]
                  .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                  .map((activity) => (
                    <div key={activity.id} className="border-l-2 border-stone-900 pl-3 py-0.5 text-xs">
                      <p className="font-semibold text-stone-900 leading-snug">{activityLabel(activity.activityType)}: {activity.message}</p>
                      {activity.assignedEmployee && (
                        <p className="mt-1 text-[10px] font-semibold text-teal-700">जिम्मेवार: {activity.assignedEmployee.nameNepali}</p>
                      )}
                      <p className="mt-1 text-[10px] text-stone-500 font-mono">
                        {activity.actorName || 'प्रणाली'} · {formatNepaliDateTime(activity.createdAt)}
                      </p>
                    </div>
                  ))
              )}
            </div>
          </Card>


          {/* 3. सार्वजनिक ट्र्याकिङ */}
          <Card title="सार्वजनिक ट्र्याकिङ" subtitle="ग्राहकले सुरक्षित रूपमा प्रगति हेर्न सक्छन्" className="p-5">
            <p className="break-all font-mono text-[10px] text-stone-600 bg-stone-50 p-2 border border-stone-200">{shareUrl}</p>
            <div className="mt-3 flex gap-2">
              <Button
                size="sm"
                variant="outline"
                icon={copied ? <CheckCircle2 size={14} /> : <Copy size={14} />}
                onClick={() => void copyShare()}
              >
                {copied ? 'कपी भयो' : 'कपी'}
              </Button>
              <a href={shareUrl} target="_blank" rel="noreferrer">
                <Button size="sm" variant="outline" icon={<ExternalLink size={14} />}>
                  खोल्नुहोस्
                </Button>
              </a>
            </div>
          </Card>
        </aside>
      </div>

      {isVoucherOpen && (
        <OrderVoucherModal order={order} onClose={() => setIsVoucherOpen(false)} />
      )}

      {dispatchModalOpen && (
        <DispatchBillModal
          order={viewingDispatch?.order || order}
          existingDispatch={viewingDispatch}
          readOnly={Boolean(viewingDispatch)}
          autoDownloadPdf={autoDownloadDispatch}
          onClose={() => {
            setDispatchModalOpen(false);
            setViewingDispatch(null);
            setAutoDownloadDispatch(false);
          }}
          onSaved={() => {
            refetchDispatches();
            queryClient.invalidateQueries({ queryKey: ['order', id] });
            queryClient.invalidateQueries({ queryKey: ['orders'] });
            queryClient.invalidateQueries({ queryKey: ['order-activities', id] });
          }}
        />
      )}
    </div>
  );
}

const getFinishingText = (fin: any): string => {
  if (!fin) return 'तोकिएको छैन';
  if (typeof fin === 'string') return fin.trim() || 'तोकिएको छैन';
  if (typeof fin === 'object') {
    const parts: string[] = [];
    if (fin.binding) parts.push(`बाइन्डिङ: ${fin.binding}`);
    if (fin.coverLamination || fin.lamination) parts.push(`लेमिनेसन: ${fin.coverLamination || fin.lamination}`);
    if (fin.foldingForms) parts.push(`फोल्डिङ: ${fin.foldingForms}`);
    if (fin.totalFolderImpression) parts.push(`इम्प्रेसन: ${fin.totalFolderImpression}`);
    if (fin.requiresNumbering && (fin.numberingFrom || fin.numberingTo)) {
      parts.push(`नम्बरिङ: ${fin.numberingFrom || '१'} देखि ${fin.numberingTo || ''}`);
    }
    return parts.length > 0 ? parts.join(' | ') : 'तोकिएको छैन';
  }
  return 'तोकिएको छैन';
};

const getMachineText = (m: any): string => {
  if (!m) return 'तोकिएको छैन';
  if (typeof m === 'string') return m.trim() || 'तोकिएको छैन';
  if (typeof m === 'object') {
    return m.name || m.title || m.label || 'तोकिएको छैन';
  }
  return 'तोकिएको छैन';
};

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  let content: React.ReactNode = value;
  if (value === null || value === undefined || value === '') {
    content = 'तोकिएको छैन';
  } else if (typeof value === 'object' && !React.isValidElement(value)) {
    content =
      Object.values(value as Record<string, any>)
        .filter((v) => typeof v === 'string' && v.trim())
        .join(' | ') || 'तोकिएको छैन';
  }

  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-0.5 font-medium text-stone-900">{content}</p>
    </div>
  );
}

function activityLabel(type: string): string {
  const labels: Record<string, string> = {
    order_created: 'अर्डर दर्ता', ownership_taken: 'काम लिइयो', ownership_dropped: 'काम छोडियो',
    task_assigned: 'काम तोकियो', department_moved: 'अर्को विभागमा पठाइयो', order_completed: 'अर्डर सम्पन्न',
    status_changed: 'स्थिति परिवर्तन', note_added: 'टिप्पणी', dispatch_generated: 'डिस्प्याच तयार',
    pdf_downloaded: 'पीडीएफ डाउनलोड', public_link_viewed: 'सार्वजनिक लिंक हेरियो', auth_failed: 'लगइन असफल',
    partial_dispatched: 'आंशिक ब्याच पठाइयो', partial_received: 'आंशिक ब्याच प्राप्त भयो',
    order_data_normalized: 'मिति सामान्यीकरण',
  };
  return labels[type] || type;
}
