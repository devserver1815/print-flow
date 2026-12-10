import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Kanban,
  LayoutList,
  MessageCircle,
  Package,
  Play,
  Plus,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Truck,
  Undo2,
  UserCheck,
  UserRound,
  Users,
  AlertTriangle,
  Columns2,
  LayoutGrid,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api, JobOrder, Department, OrderActivity } from '../../services/api';
import { DepartmentIcon } from '../../components/DepartmentIcon';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { DispatchBillModal } from '../print-ops/DispatchBillModal';
import { toNepaliDigits } from '../../locales/i18n';
import { ADToBS } from 'bikram-sambat-js';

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

// Priority display helper
const priorityBadge = (priority?: string) => {
  switch (priority?.toLowerCase()) {
    case 'urgent':
      return <Badge variant="rose">अति जरुरी (Urgent)</Badge>;
    case 'rush':
      return <Badge variant="amber">चाँडो (Rush)</Badge>;
    case 'standard':
    default:
      return <Badge variant="slate">साधारण (Standard)</Badge>;
  }
};

const isLightColor = (hex: string) => {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16) || 0;
  const g = parseInt(clean.substring(2, 4), 16) || 0;
  const b = parseInt(clean.substring(4, 6), 16) || 0;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.55;
};

export const DepartmentBoardPage: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const params = useParams<{ departmentCode?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [showCompleted, setShowCompleted] = useState(false);
  const [dispatchTargetOrder, setDispatchTargetOrder] = useState<JobOrder | null>(null);
  const [assignTargetOrder, setAssignTargetOrder] = useState<JobOrder | null>(null);
  const [assignEmployeeId, setAssignEmployeeId] = useState<string>('');
  const [assignOwnerName, setAssignOwnerName] = useState<string>('');
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    action: () => void;
  } | null>(null);

  // Queries
  const { data: departments = [], isLoading: loadingDepts } = useQuery({
    queryKey: ['departments'],
    queryFn: api.getDepartments,
  });

  const { data: orders = [], isLoading: loadingOrders, refetch: refetchOrders } = useQuery({
    queryKey: ['orders'],
    queryFn: api.getOrders,
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: api.getEmployees,
  });

  const { data: machines = [] } = useQuery({
    queryKey: ['parameters', 'machine'],
    queryFn: () => api.getParameters('machine'),
  });

  const machineOwners = useMemo(() => {
    const map = new Map<string, { ownerName: string; ownerId?: string; machineTitle: string }>();
    for (const m of machines) {
      const ownerName = m.detail?.ownerName?.trim();
      if (ownerName && !map.has(ownerName)) {
        map.set(ownerName, {
          ownerName,
          ownerId: m.detail?.ownerId || undefined,
          machineTitle: m.title,
        });
      }
    }
    return Array.from(map.values());
  }, [machines]);

  // Determine current active department
  const activeDepartment = useMemo(() => {
    if (!departments.length) return null;

    // 1. From URL param
    if (params.departmentCode) {
      const match = departments.find(
        (d) => d.code.toLowerCase() === params.departmentCode?.toLowerCase()
      );
      if (match) return match;
    }

    // 2. From logged in user department or role
    const userDeptCode =
      user?.department?.code || (user?.role !== 'admin' ? user?.role : null);
    if (userDeptCode) {
      const match = departments.find(
        (d) => d.code.toLowerCase() === userDeptCode.toLowerCase()
      );
      if (match) return match;
    }

    // 3. Fallback to first non-admin department or first available
    const nonAdmin = departments.find((d) => d.code !== 'admin');
    return nonAdmin || departments[0];
  }, [departments, params.departmentCode, user]);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['orders'] });
    queryClient.invalidateQueries({ queryKey: ['order-activities'] });
  };

  const showError = (err: any) => {
    alert(`त्रुटि: ${err?.message || 'कार्य सम्पन्न हुन सकेन।'}`);
  };

  // Mutations
  const takeTaskMutation = useMutation({
    mutationFn: (id: string) => api.takeOrderOwnership(id),
    onSuccess: () => {
      refresh();
    },
    onError: showError,
  });

  const dropTaskMutation = useMutation({
    mutationFn: (id: string) => api.dropOrderOwnership(id),
    onSuccess: () => {
      refresh();
    },
    onError: showError,
  });

  const moveTaskMutation = useMutation({
    mutationFn: (id: string) => api.moveOrderToNextDepartment(id),
    onSuccess: () => {
      refresh();
    },
    onError: showError,
  });

  const assignTaskMutation = useMutation({
    mutationFn: ({ id, employeeId, assignedToName }: { id: string; employeeId?: string; assignedToName?: string }) =>
      api.assignOrder(id, { employeeId, assignedToName }),
    onSuccess: () => {
      setAssignTargetOrder(null);
      setAssignEmployeeId('');
      setAssignOwnerName('');
      refresh();
    },
    onError: showError,
  });

  const openAssignModal = (order: JobOrder) => {
    setAssignTargetOrder(order);
    setAssignEmployeeId(order.assignedToEmployeeId || '');
    setAssignOwnerName(order.assignedToName || order.assignedToEmployee?.nameNepali || '');
  };

  // Filter orders belonging to active department
  const departmentOrders = useMemo(() => {
    if (!activeDepartment) return [];
    return orders.filter((order) => {
      const deptCode = order.currentDepartmentCode?.toLowerCase().trim();
      const targetCode = activeDepartment.code?.toLowerCase().trim();

      if (deptCode && deptCode === targetCode) return true;

      // Stage name match
      if (
        order.stage &&
        (activeDepartment.nameNepali === order.stage ||
          activeDepartment.nameNepali
            ?.toLowerCase()
            .includes(order.stage.toLowerCase()) ||
          order.stage
            .toLowerCase()
            .includes(activeDepartment.nameNepali.toLowerCase()))
      ) {
        return true;
      }

      return false;
    });
  }, [orders, activeDepartment]);

  // Sub-queues
  const isOrderCompleted = (order: JobOrder) =>
    order.status === 'completed' || order.stage === 'सम्पन्न';

  const isOrderStarted = (order: JobOrder) =>
    !isOrderCompleted(order) && order.status === 'started';

  const isOrderOpen = (order: JobOrder) =>
    !isOrderCompleted(order) && !isOrderStarted(order);

  const openOrders = useMemo(
    () => departmentOrders.filter(isOrderOpen),
    [departmentOrders]
  );
  const startedOrders = useMemo(
    () => departmentOrders.filter(isOrderStarted),
    [departmentOrders]
  );
  const completedOrders = useMemo(
    () => departmentOrders.filter(isOrderCompleted),
    [departmentOrders]
  );

  // Filter by search & priority
  const applyFilters = (list: JobOrder[]) => {
    return list.filter((order) => {
      if (priorityFilter !== 'all' && order.priority?.toLowerCase() !== priorityFilter) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        order.orderNumber?.toLowerCase().includes(q) ||
        order.jobTitle?.toLowerCase().includes(q) ||
        order.customerName?.toLowerCase().includes(q) ||
        order.phone?.toLowerCase().includes(q)
      );
    });
  };

  const filteredOpen = useMemo(() => applyFilters(openOrders), [openOrders, searchQuery, priorityFilter]);
  const filteredStarted = useMemo(() => applyFilters(startedOrders), [startedOrders, searchQuery, priorityFilter]);
  const filteredCompleted = useMemo(() => applyFilters(completedOrders), [completedOrders, searchQuery, priorityFilter]);
  const filteredAll = useMemo(() => applyFilters(departmentOrders), [departmentOrders, searchQuery, priorityFilter]);

  // Color theme
  const deptColor = activeDepartment?.color || '#0d9488';
  const isLight = isLightColor(deptColor);
  const containerBg = isLight ? deptColor : `${deptColor}25`;
  const containerBorder = isLight ? 'rgba(0,0,0,0.15)' : `${deptColor}60`;

  if (loadingDepts || loadingOrders) {
    return (
      <div className="p-8 max-w-6xl mx-auto space-y-4 animate-pulse">
        <div className="h-28 bg-stone-200 rounded" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-80 bg-stone-200 rounded" />
          <div className="h-80 bg-stone-200 rounded" />
        </div>
      </div>
    );
  }

  if (!activeDepartment) {
    return (
      <div className="p-8 max-w-xl mx-auto text-center">
        <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
        <h2 className="text-xl font-bold text-stone-900">कुनै विभाग चयन गरिएको छैन</h2>
        <p className="text-sm text-stone-600 mt-1">
          तपाईंको खातामा कुनै विभाग तोकिएको छैन वा विभाग सूची खाली छ।
        </p>
      </div>
    );
  }

  const isAdmin = user?.role === 'admin';

  return (
    <div
      className="p-4 sm:p-6 transition-colors duration-200 rounded-none border border-stone-300 min-h-[calc(100vh-80px)]"
      style={{
        backgroundColor: `${deptColor}15`,
        borderTop: `5px solid ${deptColor}`,
      }}
    >
      {/* Top Bar: Overview Link & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-black/10">
        <div className="flex items-center gap-2">
          {isAdmin && (
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 hover:text-stone-950 px-2.5 py-1 bg-white border border-black/15 shadow-2xs hover:bg-stone-50"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>समग्र ड्यासबोर्ड (Overview)</span>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasPermission('orders.create') && (
            <Link to="/orders/new">
              <Button size="sm" variant="primary" icon={<Plus size={14} />}>
                नयाँ अर्डर
              </Button>
            </Link>
          )}
          <Button
            size="sm"
            variant="outline"
            icon={<RefreshCw size={14} />}
            onClick={() => refetchOrders()}
            title="रिफ्रेस गर्नुहोस्"
          >
            रिफ्रेस
          </Button>
        </div>
      </div>

      {/* Main Board Header Banner Container */}
      <div
        className="mt-4 border p-4 sm:p-6 shadow-2xs"
        style={{
          backgroundColor: containerBg,
          borderColor: containerBorder,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className="w-12 h-12 flex items-center justify-center shadow-xs text-white"
              style={{
                backgroundColor: isLight ? '#1c1917' : deptColor,
              }}
            >
              <DepartmentIcon
                iconKey={activeDepartment.iconKey}
                departmentCode={activeDepartment.code}
                className="w-6 h-6 text-white"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-stone-950 tracking-tight">
                  ड्यासबोर्ड (Dashboard)
                </h1>
                <span className="px-2.5 py-0.5 text-xs font-bold tracking-wide font-mono bg-white text-stone-900 border border-black/15 shadow-2xs">
                  {activeDepartment.nameNepali}
                </span>
              </div>
              <p className="text-xs text-stone-700 mt-0.5 font-medium">
                {activeDepartment.nameNepali} कार्य सूची, जिम्मेवारी व्यवस्थापन तथा उत्पादन कार्यप्रवाह
              </p>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="px-3 py-2 bg-white border border-black/15 text-center min-w-[75px] shadow-2xs">
              <span className="block text-[10px] text-stone-600 font-bold">खुला काम</span>
              <span className="text-lg font-black font-mono text-blue-700">
                {toNepaliDigits(openOrders.length)}
              </span>
            </div>
            <div className="px-3 py-2 bg-white border border-black/15 text-center min-w-[75px] shadow-2xs">
              <span className="block text-[10px] text-stone-600 font-bold">सुरु गरिएको</span>
              <span className="text-lg font-black font-mono text-amber-700">
                {toNepaliDigits(startedOrders.length)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowCompleted(!showCompleted)}
              className={`px-3 py-2 border text-center min-w-[75px] shadow-2xs transition-all cursor-pointer ${
                showCompleted
                  ? 'bg-emerald-700 text-white border-emerald-800'
                  : 'bg-white border-black/15 hover:bg-stone-50'
              }`}
              title="सम्पन्न अर्डरहरू हेर्न/लुकाउन क्लिक गर्नुहोस्"
            >
              <span className={`block text-[10px] font-bold ${showCompleted ? 'text-emerald-100' : 'text-stone-600'}`}>
                सम्पन्न काम
              </span>
              <span className={`text-lg font-black font-mono ${showCompleted ? 'text-white' : 'text-emerald-700'}`}>
                {toNepaliDigits(completedOrders.length)}
              </span>
            </button>
            <div className="px-3 py-2 bg-white border border-black/15 text-center min-w-[75px] shadow-2xs">
              <span className="block text-[10px] text-stone-600 font-bold">कुल अर्डर</span>
              <span className="text-lg font-black font-mono text-stone-900">
                {toNepaliDigits(departmentOrders.length)}
              </span>
            </div>
          </div>
        </div>

        {/* Search, Filter Toolbar */}
        <div className="mt-4 pt-4 border-t border-black/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
            <input
              type="text"
              placeholder="अर्डर नं, शीर्षक, ग्राहक वा फोन खोज्नुहोस्..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1.5 text-xs border border-black/20 bg-white text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-600 w-full sm:w-72 shadow-2xs"
            />
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-black/20 bg-white text-stone-900 focus:outline-none shadow-2xs"
            >
              <option value="all">सबै प्राथमिकता</option>
              <option value="urgent">अति जरुरी (Urgent)</option>
              <option value="rush">चाँडो (Rush)</option>
              <option value="standard">साधारण (Standard)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 2-Column Board: Open and Started */}
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Column 1: Open Tasks Container */}
        <div
          className="border p-4 shadow-2xs"
          style={{
            backgroundColor: containerBg,
            borderColor: containerBorder,
          }}
        >
          <div className="flex items-center justify-between pb-3 border-b border-black/10">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
              <h2 className="text-base font-bold text-stone-950">
                खुला काम (Open Queue)
              </h2>
            </div>
            <span className="px-2 py-0.5 text-xs font-mono font-bold bg-white text-blue-900 border border-black/10 shadow-2xs">
              {toNepaliDigits(filteredOpen.length)} अर्डर
            </span>
          </div>
          <p className="text-[11px] text-stone-700 mt-1.5 mb-3 font-medium">
            समीक्षा वा काम सुरु गर्न तयार भएका अर्डरहरू (Unassigned tasks)
          </p>

          <div className="space-y-3">
            {filteredOpen.length ? (
              filteredOpen.map((order) => (
                <BoardTaskCard
                  key={order.id}
                  order={order}
                  activeDepartment={activeDepartment}
                  currentUser={user}
                  onTake={() => takeTaskMutation.mutate(order.id)}
                  onDrop={() => dropTaskMutation.mutate(order.id)}
                  onMove={() => moveTaskMutation.mutate(order.id)}
                  onDispatch={() => setDispatchTargetOrder(order)}
                  onAssign={() => openAssignModal(order)}
                  onReassign={() =>
                    confirmState?.action ||
                    setConfirmState({
                      title: 'कामको जिम्मेवारी लिनुहोस्',
                      description: `के तपाईं '${order.orderNumber}' को जिम्मेवारी आफ्नो नाममा लिन चाहनुहुन्छ?`,
                      action: () => {
                        if (user?.id) {
                          assignTaskMutation.mutate({ id: order.id, employeeId: user.id });
                        }
                      },
                    })
                  }
                  isTaking={takeTaskMutation.isPending}
                  isDropping={dropTaskMutation.isPending}
                  isMoving={moveTaskMutation.isPending}
                />
              ))
            ) : (
              <div className="py-10 text-center border border-dashed border-black/20 bg-white/70 text-stone-800 text-xs font-medium">
                यस शाखामा कुनै खुला काम उपलब्ध छैन।
              </div>
            )}
          </div>
        </div>

        {/* Column 2: Started Tasks Container */}
        <div
          className="border p-4 shadow-2xs"
          style={{
            backgroundColor: containerBg,
            borderColor: containerBorder,
          }}
        >
          <div className="flex items-center justify-between pb-3 border-b border-black/10">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600" />
              <h2 className="text-base font-bold text-stone-950">
                सुरु गरिएको (In Progress)
              </h2>
            </div>
            <span className="px-2 py-0.5 text-xs font-mono font-bold bg-white text-amber-900 border border-black/10 shadow-2xs">
              {toNepaliDigits(filteredStarted.length)} अर्डर
            </span>
          </div>
          <p className="text-[11px] text-stone-700 mt-1.5 mb-3 font-medium">
            अपरेटरले जिम्मेवारी लिई उत्पादन प्रक्रियामा रहेका अर्डरहरू
          </p>

          <div className="space-y-3">
            {filteredStarted.length ? (
              filteredStarted.map((order) => (
                <BoardTaskCard
                  key={order.id}
                  order={order}
                  activeDepartment={activeDepartment}
                  currentUser={user}
                  onTake={() => takeTaskMutation.mutate(order.id)}
                  onDrop={() => dropTaskMutation.mutate(order.id)}
                  onMove={() => moveTaskMutation.mutate(order.id)}
                  onDispatch={() => setDispatchTargetOrder(order)}
                  onAssign={() => openAssignModal(order)}
                  onReassign={() => {
                    setConfirmState({
                      title: 'जिम्मेवारी पुनः तोक्ने',
                      description: `यो काम पहिले नै तोकिएको छ। के तपाईं यसलाई आफ्नो नाममा सार्न चाहनुहुन्छ?`,
                      action: () => {
                        if (user?.id) {
                          assignTaskMutation.mutate({ id: order.id, employeeId: user.id });
                        }
                      },
                    });
                  }}
                  isTaking={takeTaskMutation.isPending}
                  isDropping={dropTaskMutation.isPending}
                  isMoving={moveTaskMutation.isPending}
                />
              ))
            ) : (
              <div className="py-10 text-center border border-dashed border-black/20 bg-white/70 text-stone-800 text-xs font-medium">
                हाल कुनै पनि काम सुरु गरिएको छैन।
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Completed Section */}
      {showCompleted && (
        <div
          className="mt-5 border p-4 shadow-2xs"
          style={{
            backgroundColor: containerBg,
            borderColor: containerBorder,
          }}
        >
          <div className="flex items-center justify-between pb-3 border-b border-black/10">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
              <h2 className="text-base font-bold text-stone-950">
                सम्पन्न काम (Completed Tasks)
              </h2>
            </div>
            <span className="px-2 py-0.5 text-xs font-mono font-bold bg-white text-emerald-900 border border-black/10 shadow-2xs">
              {toNepaliDigits(filteredCompleted.length)} अर्डर
            </span>
          </div>

          <div className="mt-3 space-y-3">
            {filteredCompleted.length ? (
              filteredCompleted.map((order) => (
                <BoardTaskCard
                  key={order.id}
                  order={order}
                  activeDepartment={activeDepartment}
                  currentUser={user}
                  onTake={() => {}}
                  onDrop={() => {}}
                  onMove={() => {}}
                  onDispatch={() => setDispatchTargetOrder(order)}
                  onAssign={() => openAssignModal(order)}
                  onReassign={() => {}}
                  isTaking={false}
                  isDropping={false}
                  isMoving={false}
                />
              ))
            ) : (
              <div className="py-8 text-center border border-dashed border-black/20 bg-white/70 text-stone-800 text-xs font-medium">
                सम्पन्न भएको अर्डर भेटिएन।
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dispatch Bill Modal (For Delivery Stage) */}
      {dispatchTargetOrder && (
        <DispatchBillModal
          order={dispatchTargetOrder}
          onClose={() => setDispatchTargetOrder(null)}
          onSaved={() => {
            setDispatchTargetOrder(null);
            refresh();
          }}
        />
      )}

      {/* Assign Work Modal (काम दिनुहोस्) */}
      {assignTargetOrder && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-900 shadow-2xl w-full max-w-md p-5 space-y-4">
            <div className="border-b border-stone-200 pb-2.5">
              <h3 className="text-sm font-black text-stone-900 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-teal-700" />
                <span>काम दिनुहोस् (Assign Work)</span>
              </h3>
              <p className="text-xs text-stone-600 mt-0.5">
                अर्डर: <strong className="font-mono">{assignTargetOrder.orderNumber}</strong> — {assignTargetOrder.jobTitle}
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  कर्मचारी छान्नुहोस् (Employee)
                </label>
                <select
                  value={assignEmployeeId}
                  onChange={(e) => {
                    const empId = e.target.value;
                    const emp = employees.find((item) => item.id === empId);
                    setAssignEmployeeId(empId);
                    setAssignOwnerName(emp ? emp.nameNepali : '');
                  }}
                  className="w-full px-3 py-2 text-xs border border-stone-300 bg-white text-stone-900 focus:outline-none focus:border-stone-900"
                >
                  <option value="">-- कर्मचारी छान्नुहोस् --</option>
                  {employees.filter((emp) => emp.isActive).map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.nameNepali} ({emp.designationNepali || emp.role})
                    </option>
                  ))}
                </select>
              </div>

              {machineOwners.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    वा मेसिन धनी छान्नुहोस् (Machine Owner)
                  </label>
                  <select
                    value={machineOwners.some((o) => o.ownerName === assignOwnerName) ? assignOwnerName : ''}
                    onChange={(e) => {
                      const ownerName = e.target.value;
                      const owner = machineOwners.find((o) => o.ownerName === ownerName);
                      setAssignEmployeeId(owner?.ownerId || '');
                      setAssignOwnerName(ownerName);
                    }}
                    className="w-full px-3 py-2 text-xs border border-stone-300 bg-white text-stone-900 focus:outline-none focus:border-stone-900"
                  >
                    <option value="">-- मेसिन धनी छान्नुहोस् --</option>
                    {machineOwners.map((o) => (
                      <option key={o.ownerName} value={o.ownerName}>
                        {o.ownerName} ({o.machineTitle})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setAssignTargetOrder(null);
                  setAssignEmployeeId('');
                  setAssignOwnerName('');
                }}
              >
                रद्द गर्नुहोस्
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={(!assignEmployeeId && !assignOwnerName) || assignTaskMutation.isPending}
                onClick={() => {
                  assignTaskMutation.mutate({
                    id: assignTargetOrder.id,
                    employeeId: assignEmployeeId || undefined,
                    assignedToName: assignOwnerName || undefined,
                  });
                }}
              >
                {assignTaskMutation.isPending ? 'तोकिँदैछ...' : 'काम दिनुहोस्'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Reassignment Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!confirmState}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel="पुष्टि गर्नुहोस्"
        onClose={() => setConfirmState(null)}
        onConfirm={() => {
          confirmState?.action();
          setConfirmState(null);
        }}
      />
    </div>
  );
};

// ==========================================
// BoardTaskCard Component (MVP KanbanTaskCard equivalent)
// ==========================================
interface BoardTaskCardProps {
  order: JobOrder;
  activeDepartment: Department;
  currentUser: any;
  onTake: () => void;
  onDrop: () => void;
  onMove: () => void;
  onDispatch: () => void;
  onAssign: () => void;
  onReassign: () => void;
  isTaking: boolean;
  isDropping: boolean;
  isMoving: boolean;
}

const BoardTaskCard: React.FC<BoardTaskCardProps> = ({
  order,
  activeDepartment,
  currentUser,
  onTake,
  onDrop,
  onMove,
  onDispatch,
  onAssign,
  onReassign,
  isTaking,
  isDropping,
  isMoving,
}) => {
  const [commentText, setCommentText] = useState('');
  const [showComments, setShowComments] = useState(false);
  const queryClient = useQueryClient();

  const isCompleted = order.status === 'completed' || order.stage === 'सम्पन्न';
  const isDelivery =
    activeDepartment.code === 'delivery' ||
    activeDepartment.code?.toLowerCase().includes('deliver') ||
    order.currentDepartmentCode === 'delivery' ||
    order.stage?.includes('डेलिभरी') ||
    order.stage?.includes('Dispatch');

  // Check assignment
  const assignedToId = order.assignedToEmployeeId;
  const isAssigned = Boolean(assignedToId || order.assignedToName);
  const isAssignedToMe =
    Boolean(assignedToId) &&
    (assignedToId === currentUser?.id ||
      order.assignedToEmployee?.employeeCode === currentUser?.employeeCode);
  const isAssignedToOther = isAssigned && !isAssignedToMe;
  const assigneeName = order.assignedToEmployee?.nameNepali || order.assignedToName || 'तोकिएको छैन';
  const isStarted = order.status === 'started';
  const isAdmin = currentUser?.role === 'admin';

  // Comments / Activities query
  const { data: activities = [], refetch: refetchActivities } = useQuery({
    queryKey: ['order-activities', order.id],
    queryFn: () => api.getOrderActivities(order.id),
    enabled: showComments,
  });

  const addNoteMutation = useMutation({
    mutationFn: (note: string) => api.addOrderNote(order.id, note),
    onSuccess: () => {
      setCommentText('');
      refetchActivities();
      queryClient.invalidateQueries({ queryKey: ['order-activities', order.id] });
    },
    onError: (err: any) => alert(`नोट थप्न सकिएन: ${err?.message || ''}`),
  });

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (commentText.trim()) {
      addNoteMutation.mutate(commentText.trim());
    }
  };

  const deptColor = activeDepartment.color || '#0d9488';

  return (
    <article className="border border-stone-300 bg-white p-3.5 shadow-2xs hover:shadow-xs transition-shadow">
      {/* Top row: Order number, Priority & Stage */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <span
              className="p-1 rounded-xs"
              style={{ backgroundColor: `${deptColor}20`, color: deptColor }}
            >
              <DepartmentIcon
                iconKey={activeDepartment.iconKey}
                departmentCode={activeDepartment.code}
                className="w-3 h-3"
              />
            </span>
            <Link
              to={`/order-status/${encodeURIComponent(order.orderNumber)}`}
              className="font-mono text-xs font-black text-stone-900 hover:text-stone-700 hover:underline"
              title="टाइमलाइन हेर्नुहोस्"
            >
              {order.orderNumber}
            </Link>
          </div>
          <h3 className="text-sm font-bold text-stone-950 mt-1 line-clamp-1 leading-snug">
            {order.jobTitle}
          </h3>
        </div>
        <div className="shrink-0">{priorityBadge(order.priority)}</div>
      </div>

      {/* Customer & Specs */}
      <div className="mt-2 text-xs text-stone-600 space-y-0.5">
        <p className="truncate">
          <span className="font-semibold text-stone-800">{order.customerName}</span>
          {order.phone && <span className="text-stone-400"> · {order.phone}</span>}
        </p>
        <p className="text-[11px] text-stone-500">
          कागज: {order.paperType || '—'} · परिमाण:{' '}
          <strong className="text-stone-800 font-mono">
            {toNepaliDigits(order.quantity)} थान
          </strong>
        </p>
        {order.deliveryDate && (
          <p className="text-[11px] font-medium text-stone-700">
            बुझाउनुपर्ने मिति:{' '}
            <strong className="text-stone-900">
              {toNepaliDigits(order.deliveryDate)}
            </strong>
          </p>
        )}
      </div>

      {/* Assignee Status Bar */}
      <div className="mt-2.5 py-1 px-2 text-[11px] rounded-xs flex items-center justify-between gap-2 border bg-stone-50 border-stone-200">
        <div className="flex items-center gap-1.5 truncate">
          <UserRound className="w-3.5 h-3.5 text-stone-500 shrink-0" />
          <span className="text-stone-600">काम गर्ने:</span>
          {isAssignedToMe ? (
            <span className="font-bold text-emerald-800 flex items-center gap-1">
              <UserCheck className="w-3 h-3" />
              तपाईंको जिम्मेवारीमा
            </span>
          ) : isAssignedToOther ? (
            <span className="font-bold text-amber-900 truncate">
              {assigneeName}
            </span>
          ) : (
            <span className="text-stone-400 italic">तोकिएको छैन</span>
          )}
        </div>
        {order.stage && (
          <span className="text-[10px] px-1.5 py-0.2 bg-stone-200/70 font-semibold text-stone-700 shrink-0">
            {order.stage}
          </span>
        )}
      </div>

      {/* Actions Toolbar */}
      <div className="mt-3 pt-2.5 border-t border-stone-200 flex flex-wrap items-center justify-between gap-1.5">
        <Link
          to={`/orders/${order.id}`}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold border border-stone-300 bg-stone-50 hover:bg-stone-100 text-stone-800"
        >
          <span>विवरण</span>
          <ExternalLink size={12} />
        </Link>

        <div className="flex flex-wrap items-center gap-1.5">
          {!isCompleted && (
            <button
              type="button"
              onClick={onAssign}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold border border-teal-600 bg-teal-50 hover:bg-teal-100 text-teal-800 shadow-2xs"
              title="कर्मचारी वा मेसिन धनीलाई काम दिनुहोस्"
            >
              <UserCheck size={12} />
              <span>काम दिनुहोस्</span>
            </button>
          )}

          {!isCompleted && !isStarted && (
            <button
              type="button"
              onClick={onTake}
              disabled={isTaking}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-emerald-700 hover:bg-emerald-800 text-white shadow-2xs disabled:opacity-50"
            >
              <Play size={12} />
              <span>{isTaking ? 'लिइँदै...' : 'काम सुरु गर्नुहोस्'}</span>
            </button>
          )}

          {!isCompleted && isStarted && (isAssignedToMe || isAdmin || !assignedToId) && (
            <>
              <button
                type="button"
                onClick={onDrop}
                disabled={isDropping}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 disabled:opacity-50"
                title="जिम्मेवारी छोड्नुहोस्"
              >
                <Undo2 size={12} />
                <span>छोड्नुहोस्</span>
              </button>

              {isDelivery ? (
                <button
                  type="button"
                  onClick={onDispatch}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-blue-700 hover:bg-blue-800 text-white shadow-2xs"
                >
                  <Truck size={12} />
                  <span>चलानी तयार</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onMove}
                  disabled={isMoving}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-stone-900 hover:bg-stone-800 text-white shadow-2xs disabled:opacity-50"
                >
                  <CheckCircle2 size={12} />
                  <span>{isMoving ? 'पठाउँदै...' : 'सम्पन्न / अघि बढाउने'}</span>
                </button>
              )}
            </>
          )}

          {!isCompleted && isStarted && isAssignedToOther && !isAdmin && (
            <button
              type="button"
              onClick={onReassign}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold bg-amber-700 hover:bg-amber-800 text-white shadow-2xs"
            >
              <span>मेरो नाममा सार्नुहोस्</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Comments Accordion */}
      <div className="mt-2.5 pt-2 border-t border-stone-100">
        <button
          type="button"
          onClick={() => setShowComments(!showComments)}
          className="flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase text-stone-500 hover:text-stone-800"
        >
          <MessageCircle size={12} />
          <span>टिप्पणी तथा नोटहरू {showComments ? '▲' : '▼'}</span>
        </button>

        {showComments && (
          <div className="mt-2 space-y-2 bg-stone-50 p-2 border border-stone-200">
            {activities.length ? (
              <div className="max-h-28 overflow-y-auto space-y-1 pr-1 text-[11px]">
                {activities
                  .filter((a) => a.activityType === 'note_added' || a.message)
                  .slice(0, 4)
                  .map((act) => (
                    <div key={act.id} className="bg-white p-1.5 border border-stone-200 rounded-2xs">
                      <p className="text-stone-800">{act.message}</p>
                      <span className="text-[9px] text-stone-400 font-mono">
                        {act.actorName || 'कर्मचारी'} · {formatNepaliDateTime(act.createdAt)}
                      </span>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="text-[10px] text-stone-400 italic">कुनै टिप्पणी छैन।</p>
            )}

            <form onSubmit={handleAddNote} className="flex gap-1 mt-1">
              <input
                type="text"
                placeholder="नयाँ नोट लेख्नुहोस्..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="flex-1 px-2 py-1 text-xs border border-stone-300 bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!commentText.trim() || addNoteMutation.isPending}
                className="px-2.5 py-1 bg-stone-900 hover:bg-stone-800 text-white text-xs disabled:opacity-50"
              >
                <Send size={12} />
              </button>
            </form>
          </div>
        )}
      </div>
    </article>
  );
};
