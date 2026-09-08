import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Kanban,
  Layers,
  Printer,
  Scissors,
  Truck,
  ArrowRight,
  Clock,
  User,
  CheckCircle2,
  RotateCw,
  Plus,
  Search,
  Filter,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { api, JobOrder, getActiveRole } from '../../services/api';
import { t, toNepaliDigits, formatNepaliCurrency } from '../../locales/i18n';
import { getDueTiming } from '../../utils/dueTiming';

interface ProductionStageConfig {
  key: string;
  code: string;
  stepNumber: string;
  name: string;
  subtitle: string;
  icon: React.ReactNode;
  headerBg: string;
  badgeTone: 'blue' | 'teal' | 'purple' | 'emerald';
  nextStage: string;
  nextActionLabel: string;
}

const PRODUCTION_STAGES: ProductionStageConfig[] = [
  {
    key: 'stage-design',
    code: 'design',
    stepNumber: '१',
    name: 'डिजाइन तथा पूर्व-प्रेस',
    subtitle: 'कम्प्युटर डिजाइन, लेआउट, कलर सेपरेसन तथा प्रुफिङ',
    icon: <Layers className="w-5 h-5 text-stone-800" />,
    headerBg: 'border-b border-stone-200 bg-stone-50/80',
    badgeTone: 'blue',
    nextStage: 'प्लेट',
    nextActionLabel: 'प्लेट / छपाईमा लैजानुहोस्',
  },
  {
    key: 'stage-print',
    code: 'print',
    stepNumber: '२',
    name: 'प्लेट तथा अफसेट छपाई',
    subtitle: 'सीटीपी प्लेट मेकिङ, मेशिन सेटअप तथा प्रेस रन',
    icon: <Printer className="w-5 h-5 text-stone-800" />,
    headerBg: 'border-b border-stone-200 bg-stone-50/80',
    badgeTone: 'teal',
    nextStage: 'फिनिसिङ',
    nextActionLabel: 'फिनिसिङमा पठाउनुहोस्',
  },
  {
    key: 'stage-post-print',
    code: 'post_print',
    stepNumber: '३',
    name: 'फिनिसिङ तथा बाइन्डिङ',
    subtitle: 'कटिङ, फोल्डिङ, लेमिनेसन, नम्बरिङ तथा बाइन्डिङ',
    icon: <Scissors className="w-5 h-5 text-stone-800" />,
    headerBg: 'border-b border-stone-200 bg-stone-50/80',
    badgeTone: 'purple',
    nextStage: 'सम्पन्न',
    nextActionLabel: 'डेलिभरी / सम्पन्न गर्नुहोस्',
  },
  {
    key: 'stage-delivery',
    code: 'delivery',
    stepNumber: '४',
    name: 'प्याकिङ तथा डेलिभरी',
    subtitle: 'अन्तिम क्वालिटी चेक, बक्स प्याकिङ तथा ग्राहक वितरण',
    icon: <Truck className="w-5 h-5 text-stone-800" />,
    headerBg: 'border-b border-stone-200 bg-stone-50/80',
    badgeTone: 'emerald',
    nextStage: 'सम्पन्न',
    nextActionLabel: 'सम्पन्न प्रमाणित गर्नुहोस्',
  },
];

export const ProductionMapPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const { data: orders = [], isLoading: loadingOrders, refetch } = useQuery({
    queryKey: ['orders'],
    queryFn: api.getOrders,
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) =>
      api.updateOrderStatus(id, stage),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (err: any) => {
      alert(err.message || 'स्थिति अद्यावधिक गर्न सकिएन');
    },
  });

  // Filter orders by 4 stages
  const getStageOrders = (stageCode: string) => {
    return orders.filter((order) => {
      // Completed orders go to Completed archive
      if (order.stage === 'सम्पन्न' || order.status === 'completed') return false;

      // Filter by search query if present
      if (search.trim()) {
        const q = search.toLowerCase();
        const matches =
          order.jobTitle.toLowerCase().includes(q) ||
          order.customerName.toLowerCase().includes(q) ||
          order.orderNumber.toLowerCase().includes(q);
        if (!matches) return false;
      }

      // Check currentDepartmentCode or stage
      if (order.currentDepartmentCode) {
        if (order.currentDepartmentCode === stageCode) return true;
      }

      // Fallback stage to department mapping
      if (stageCode === 'design') return order.stage === 'नयाँ' || order.stage === 'डिजाइन';
      if (stageCode === 'print') return order.stage === 'प्लेट' || order.stage === 'छपाई';
      if (stageCode === 'post_print') return order.stage === 'फिनिसिङ';
      if (stageCode === 'delivery') return order.stage === 'डेलिभरी' as any;
      return false;
    });
  };

  const activeOrdersCount = orders.filter((o) => o.stage !== 'सम्पन्न').length;
  const completedOrdersCount = orders.filter((o) => o.stage === 'सम्पन्न').length;

  return (
    <div className="space-y-5 w-full min-w-0">
      {/* Top Header */}
      <PageHeader
        title={t.productionMap.title}
        subtitle="२ पङ्क्ति र २ स्तम्भमा व्यवस्थित उत्पादन कार्यप्रवाह तथा प्रत्यक्ष कानबान बोर्ड"
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              icon={<RotateCw className="w-4 h-4" />}
            >
              {t.common.refresh}
            </Button>
            <Link to="/orders/new">
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="w-4 h-4" />}
              >
                {t.nav.newOrder}
              </Button>
            </Link>
          </div>
        }
      />

      {/* Quick Summary & Search Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 bg-white p-3.5 rounded-none border border-stone-200 shadow-xs">
        {/* Metric Badges */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-none bg-stone-900 text-white text-xs font-semibold shadow-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>कुल सक्रिय अर्डरहरू: <strong className="font-mono">{toNepaliDigits(activeOrdersCount)}</strong></span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-none bg-stone-100 border border-stone-200 text-xs font-semibold text-stone-700">
            <span>डिजाइन: <strong className="font-mono">{toNepaliDigits(getStageOrders('design').length)}</strong></span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-none bg-stone-100 border border-stone-200 text-xs font-semibold text-stone-700">
            <span>प्रेस: <strong className="font-mono">{toNepaliDigits(getStageOrders('print').length)}</strong></span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-none bg-stone-100 border border-stone-200 text-xs font-semibold text-stone-700">
            <span>फिनिसिङ: <strong className="font-mono">{toNepaliDigits(getStageOrders('post_print').length)}</strong></span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-none bg-stone-100 border border-stone-200 text-xs font-semibold text-stone-700">
            <span>सम्पन्न: <strong className="font-mono">{toNepaliDigits(completedOrdersCount)}</strong></span>
          </div>
        </div>

        {/* In-Map Search Input */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="अर्डर नं., काम वा ग्राहकबाट खोज्नुहोस्..."
            className="w-full text-xs sm:text-sm pl-9 pr-3.5 py-2 rounded-none bg-stone-50 border border-stone-200 text-stone-900 font-medium placeholder:text-stone-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-stone-900/10 focus:border-stone-900 shadow-xs transition-all"
          />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2 ROWS x 2 COLUMNS STAGES GRID (उत्पादन चरणहरू - २ स्तम्भ x २ पङ्क्ति)      */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 w-full min-w-0">
        {PRODUCTION_STAGES.map((stage) => {
          const stageOrders = getStageOrders(stage.code);

          return (
            <div
              key={stage.key}
              className="bg-white border border-stone-200 rounded-none shadow-xs overflow-hidden flex flex-col h-[660px] min-w-0 production-section"
            >
              {/* Stage Header Banner */}
              <div
                className={`p-3.5 border-b flex items-center justify-between gap-2 h-[100px] shrink-0 ${stage.headerBg}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-none bg-stone-900 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                    {stage.stepNumber}
                  </div>
                  <div>
                    <h3 className="font-bold text-stone-900 text-sm sm:text-base flex items-center gap-2">
                      {stage.icon}
                      <span>{stage.name}</span>
                    </h3>
                    <p className="text-[11px] text-stone-500 mt-0.5 font-medium">
                      {stage.subtitle}
                    </p>
                  </div>
                </div>

                <Badge variant={stageOrders.length > 0 ? stage.badgeTone : 'slate'}>
                  {stageOrders.length > 0
                    ? `${toNepaliDigits(stageOrders.length)} अर्डर सक्रिय`
                    : 'खाली छ'}
                </Badge>
              </div>

              {/* Stage Content Container */}
              <div tabIndex={0} role="region" aria-label={`${stage.name}: ${t.rearrangement.scroll}`} className="p-3 flex-1 min-h-0 overflow-x-auto overflow-y-hidden bg-[#fbfbf9] production-scroll">
                {loadingOrders ? (
                  <div className="py-16 text-center text-xs text-stone-400 font-medium">
                    {t.common.loading}
                  </div>
                ) : stageOrders.length === 0 ? (
                  <div className="py-16 text-center text-xs text-stone-400 font-medium px-4 border border-dashed border-stone-300 bg-white rounded-none">
                    <CheckCircle2 className="w-7 h-7 mx-auto text-stone-300 mb-2" />
                    <p className="font-bold text-stone-700">
                      यस चरणमा हाल कुनै सक्रिय अर्डर छैन।
                    </p>
                    <p className="text-[11px] text-stone-500 mt-1">
                      अघिल्लो चरणबाट अर्डर पठाउँदा वा नयाँ अर्डर सुरु गर्दा यहाँ सूचीकृत हुन्छ।
                    </p>
                  </div>
                ) : (
                  /* Two fixed rows, with additional columns scrolling horizontally. */
                  <div className="production-card-grid">
                    {stageOrders.map((order) => {
                      const due = getDueTiming(order.deliveryDate);

                      return (
                        <div
                          key={order.id}
                          className="p-3 min-w-0 overflow-hidden border border-stone-200 hover:border-stone-900 transition-all bg-white shadow-xs rounded-none flex flex-col justify-between gap-2 group"
                        >
                          {/* Card Top: Order Number, Tracking, & Priority */}
                          <div>
                            <div className="flex items-center justify-between gap-1 mb-1.5">
                              <Link
                                to={`/order-status/${encodeURIComponent(order.orderNumber)}`}
                                className="font-mono text-xs font-black text-stone-950 hover:underline"
                              >
                                {order.orderNumber}
                              </Link>
                              <div className="flex items-center gap-1">
                                {order.priority === 'urgent' && (
                                  <Badge variant="rose">अति जरुरी</Badge>
                                )}
                                {order.priority === 'rush' && (
                                  <Badge variant="amber">छिटो</Badge>
                                )}
                                <Badge variant="slate">{order.stage}</Badge>
                              </div>
                            </div>

                            {/* Job Title */}
                            <h4 className="font-bold text-stone-900 text-sm leading-snug line-clamp-2">
                              {order.jobTitle}
                            </h4>

                            {/* Customer Details */}
                            <div className="flex items-center gap-1.5 text-xs text-stone-600 mt-1.5">
                              <User className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              <span className="truncate font-medium text-stone-800">{order.customerName}</span>
                              {order.phone && (
                                <span className="text-[10px] text-stone-500 font-mono">
                                  ({order.phone})
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Technical Spec Pill */}
                          <div className="bg-stone-50/80 p-2 rounded-none text-xs space-y-1 border border-stone-200/60">
                            <div className="flex justify-between items-center text-stone-600">
                              <span className="text-stone-500 text-[11px] font-medium">परिमाण:</span>
                              <span className="font-bold text-stone-900">
                                {toNepaliDigits(order.quantity)} थान
                              </span>
                            </div>
                            {order.paperType && (
                              <div className="flex justify-between items-center text-stone-600">
                                <span className="text-stone-500 text-[11px] font-medium">कागज:</span>
                                <span
                                  className="font-semibold text-stone-800 truncate max-w-[130px] text-[11px]"
                                  title={order.paperType}
                                >
                                  {order.paperType}
                                </span>
                              </div>
                            )}
                            <div className="flex justify-between items-center text-stone-600">
                              <span className="text-stone-500 text-[11px] font-medium">कुल रकम:</span>
                              <span className="font-black text-stone-950 text-[11px] font-mono">
                                {formatNepaliCurrency(order.totalPrice)}
                              </span>
                            </div>
                          </div>

                          {/* Bottom Row: Due timing and Next Action Button */}
                          <div className="pt-2 border-t border-stone-100 flex flex-wrap items-center justify-between gap-1">
                            <div className="flex items-center gap-1 text-[11px]">
                              <Clock className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              <span className={`text-[11px] font-semibold ${due.tone}`}>{due.label}</span>
                            </div>

                            <Button
                              variant="outline"
                              size="sm"
                              disabled={updateStatusMutation.isPending}
                              onClick={() =>
                                updateStatusMutation.mutate({
                                  id: order.id,
                                  stage: stage.nextStage,
                                })
                              }
                              className="text-[11px] py-1 px-2.5 h-7 border-stone-800 text-stone-900 hover:bg-stone-900 hover:text-white font-bold transition-all"
                            >
                              <span>{stage.nextActionLabel}</span>
                              <ArrowRight className="w-3 h-3 ml-1" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
