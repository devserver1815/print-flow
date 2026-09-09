import React, { useState, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileDown,
  FileText,
  Package,
  UserCheck,
  UserMinus,
  Activity,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { PageHeader } from '../../components/PageHeader';
import { toNepaliDigits } from '../../locales/i18n';
import { OrderVoucherModal } from './OrderVoucherModal';

const stageLabels = ['नयाँ', 'डिजाइन', 'प्लेट', 'छपाई', 'फिनिसिङ', 'सम्पन्न'];

export function JobOrderDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState('');
  const [isVoucherOpen, setIsVoucherOpen] = useState(false);

  const { data: order, isLoading, error } = useQuery({
    queryKey: ['order', id],
    queryFn: () => api.getOrderById(id),
    enabled: Boolean(id),
  });

  const { data: activities = [] } = useQuery({
    queryKey: ['order-activities', id],
    queryFn: () => api.getOrderActivities(id),
    enabled: Boolean(id),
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

  const effectiveStages = useMemo(() => {
    if (!order) return stageLabels;
    if (order.customWorkflowStages && order.customWorkflowStages.length > 0) {
      const sorted = [...order.customWorkflowStages].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      return sorted.map((s) => s.departmentName);
    }
    if (order.workflowTemplate?.steps && order.workflowTemplate.steps.length > 0) {
      const sorted = [...order.workflowTemplate.steps].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      return sorted.map((s) => s.department?.nameNepali || 'विभाग');
    }
    return stageLabels;
  }, [order]);

  const currentIdx = order ? effectiveStages.indexOf(order.stage) : -1;
  const nextStage = currentIdx >= 0 && currentIdx < effectiveStages.length - 1 ? effectiveStages[currentIdx + 1] : null;

  const advanceStage = useMutation({
    mutationFn: (targetStage: string) => api.updateOrderStatus(order!.id, targetStage),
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
  const current = Math.max(0, stageLabels.indexOf(order.stage));
  const details = order.extraProductionDetails || {};
  const isItemOrder =
    details.templateType === 'product-order' ||
    order.paperType === 'सामान / स्टोर आपूर्ति' ||
    order.orderNumber?.startsWith('PRD');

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
        action={
          <Button
            variant="primary"
            size="sm"
            icon={<FileDown size={15} />}
            onClick={() => setIsVoucherOpen(true)}
          >
            डाउनलोड
          </Button>
        }
      />

      <section className="border-t-4 border-teal-500 bg-stone-950 p-5 text-white shadow-sm print:border-stone-900 print:bg-white print:text-stone-900">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs">{order.orderNumber}</span>
              <Badge variant="slate">{order.priority || 'standard'}</Badge>
            </div>
            <h1 className="mt-3 text-xl font-black sm:text-3xl">{order.jobTitle}</h1>
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-stone-300 print:text-stone-700">
              <span className="inline-flex items-center gap-1">
                <Package size={14} /> {toNepaliDigits(order.quantity)} थान
              </span>
              <span className="inline-flex items-center gap-1">
                <FileText size={14} /> {isItemOrder ? 'सामान अर्डर' : order.paperType}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar size={14} /> {order.deliveryDate ? toNepaliDigits(order.deliveryDate) : 'मिति छैन'}
              </span>
            </div>
          </div>
          <div className="min-w-52 border border-stone-700 bg-stone-900 p-4 print:border-stone-300 print:bg-stone-50">
            <p className="text-[10px] uppercase tracking-wider text-stone-400">हालको उत्पादन चरण</p>
            <p className="mt-1 text-lg font-bold text-teal-300 print:text-teal-800">{order.stage}</p>
            <p className="mt-2 text-xs text-stone-400">
              {order.assignedToEmployee?.nameNepali
                ? `${order.assignedToEmployee.nameNepali} जिम्मेवार`
                : 'अहिलेसम्म जिम्मेवारी लिइएको छैन'}
            </p>
          </div>
        </div>
        <div
          className="mt-5 grid gap-1 border-t border-stone-800 pt-4 text-[10px]"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, effectiveStages.length)}, minmax(0, 1fr))` }}
        >
          {effectiveStages.map((stage: string, index: number) => (
            <div
              key={stage + index}
              className={
                index <= currentIdx
                  ? 'font-bold text-teal-300 print:text-teal-800'
                  : 'text-stone-500'
              }
            >
              {index < currentIdx ? '●' : index === currentIdx ? '◉' : '○'} {stage}
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_310px]">
        <div className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            <Card title="उत्पादन विवरण" subtitle="काम सुरु गर्न आवश्यक विवरण" className="p-5">
              <div className="space-y-3 text-sm">
                <Detail label="अर्डर प्रकार" value={isItemOrder ? 'सामान अर्डर' : 'प्रिन्ट अर्डर'} />
                <Detail
                  label="मेसिन"
                  value={details.machine || details.selectedMachine || details.machineName || 'तोकिएको छैन'}
                />
                <Detail label="फिनिसिङ" value={details.finishing?.binding || details.finishing || 'तोकिएको छैन'} />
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
                activities
                  .slice()
                  .reverse()
                  .map((activity) => (
                    <div key={activity.id} className="border-l-2 border-stone-900 pl-3 py-0.5 text-xs">
                      <p className="font-semibold text-stone-900 leading-snug">{activity.message}</p>
                      <p className="mt-1 text-[10px] text-stone-500 font-mono">
                        {activity.actorName || 'प्रणाली'} · {new Date(activity.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))
              )}
            </div>
          </Card>

          {/* 2. कार्य केन्द्र (Kam xodnuhos, Kam sampanna garnuhos/next stage, Internal status chain, Download) */}
          <Card title="कार्य केन्द्र" subtitle={`हालको चरण: ${order.stage}`} className="p-5">
            <div className="space-y-2.5">
              {/* Task assignment / drop / next stage */}
              {!isAssigned ? (
                <Button
                  className="w-full"
                  variant="primary"
                  icon={<UserCheck size={15} />}
                  disabled={takeTask.isPending}
                  onClick={() => takeTask.mutate()}
                >
                  {takeTask.isPending ? 'लिँदैछ...' : 'यो कामको जिम्मेवारी लिनुहोस्'}
                </Button>
              ) : isAssignedToMe || isAdmin ? (
                <div className="space-y-2">
                  {nextStage ? (
                    <Button
                      className="w-full"
                      variant="primary"
                      icon={<ArrowRight size={15} />}
                      disabled={advanceStage.isPending}
                      onClick={() => advanceStage.mutate(nextStage)}
                    >
                      {advanceStage.isPending
                        ? 'अघि बढाइँदैछ...'
                        : `काम सम्पन्न गरी '${nextStage}' मा लैजानुहोस्`}
                    </Button>
                  ) : (
                    <Button
                      className="w-full"
                      variant="primary"
                      icon={<CheckCircle2 size={15} />}
                      disabled={advanceStage.isPending || order.stage === 'सम्पन्न'}
                      onClick={() => advanceStage.mutate('सम्पन्न')}
                    >
                      {order.stage === 'सम्पन्न' ? 'अर्डर सम्पन्न भइसकेको छ' : 'काम सम्पन्न गर्नुहोस्'}
                    </Button>
                  )}

                  <Button
                    className="w-full"
                    variant="outline"
                    icon={<UserMinus size={15} />}
                    disabled={dropTask.isPending}
                    onClick={() => dropTask.mutate()}
                  >
                    {dropTask.isPending ? 'छोडिँदैछ...' : 'काम छोड्नुहोस्'}
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 p-2.5 flex items-center gap-2">
                    <UserCheck size={14} className="text-amber-700 shrink-0" />
                    <span>
                      यो काम <strong>{order.assignedToEmployee?.nameNepali || 'अन्य कर्मचारी'}</strong> ले लिनुभएको छ।
                    </span>
                  </div>
                  {isAdmin && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 text-xs"
                        disabled={dropTask.isPending}
                        onClick={() => dropTask.mutate()}
                      >
                        काम हटाउनुहोस्
                      </Button>
                      {nextStage && (
                        <Button
                          size="sm"
                          variant="primary"
                          className="flex-1 text-xs"
                          disabled={advanceStage.isPending}
                          onClick={() => advanceStage.mutate(nextStage)}
                        >
                          {nextStage} मा लैजानुहोस्
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Private / Internal status chain viewing button */}
              <Link to={`/order-status/${encodeURIComponent(order.orderNumber)}`} className="block">
                <Button
                  variant="outline"
                  className="w-full text-stone-800"
                  icon={<Activity size={15} />}
                >
                  आन्तरिक स्थिति चेन (Status Chain)
                </Button>
              </Link>

              {/* A4 Voucher Preview / Download */}
              <Button
                className="w-full"
                variant="outline"
                icon={<FileDown size={15} />}
                onClick={() => setIsVoucherOpen(true)}
              >
                डाउनलोड (A4 भौचर)
              </Button>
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
    </div>
  );
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) { return <div><p className="text-[10px] font-bold uppercase tracking-wide text-stone-500">{label}</p><p className="mt-0.5 font-medium text-stone-900">{value}</p></div>; }
