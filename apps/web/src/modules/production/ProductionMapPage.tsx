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
    name: 'डिजाइन तथा पूर्व-प्रेस (Design & Pre-Press)',
    subtitle: 'कम्प्युटर डिजाइन, लेआउट, कलर सेपरेसन तथा प्रुफिङ',
    icon: <Layers className="w-5 h-5 text-blue-600" />,
    headerBg: 'border-blue-200 bg-blue-50/70',
    badgeTone: 'blue',
    nextStage: 'प्लेट',
    nextActionLabel: 'प्लेट / छपाईमा लैजानुहोस्',
  },
  {
    key: 'stage-print',
    code: 'print',
    stepNumber: '२',
    name: 'प्लेट तथा अफसेट छपाई (CTP & Offset Print)',
    subtitle: 'CTP प्लेट मेकिङ, मेशिन सेटअप तथा प्रेस रन',
    icon: <Printer className="w-5 h-5 text-teal-600" />,
    headerBg: 'border-teal-200 bg-teal-50/70',
    badgeTone: 'teal',
    nextStage: 'फिनिसिङ',
    nextActionLabel: 'फिनिसिङमा पठाउनुहोस्',
  },
  {
    key: 'stage-post-print',
    code: 'post_print',
    stepNumber: '३',
    name: 'फिनिसिङ तथा बाइन्डिङ (Post-Print & Finishing)',
    subtitle: 'कटिङ, फोल्डिङ, लेमिनेसन, नम्बरिङ तथा बाइन्डिङ',
    icon: <Scissors className="w-5 h-5 text-purple-600" />,
    headerBg: 'border-purple-200 bg-purple-50/70',
    badgeTone: 'purple',
    nextStage: 'सम्पन्न',
    nextActionLabel: 'डेलिभरी / सम्पन्न गर्नुहोस्',
  },
  {
    key: 'stage-delivery',
    code: 'delivery',
    stepNumber: '४',
    name: 'प्याकिङ तथा डेलिभरी (Packing & Dispatch)',
    subtitle: 'अन्तिम क्वालिटी चेक, बक्स प्याकिङ तथा ग्राहक वितरण',
    icon: <Truck className="w-5 h-5 text-emerald-600" />,
    headerBg: 'border-emerald-200 bg-emerald-50/70',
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
    <div className="space-y-5 w-full">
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
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
        {/* Metric Badges */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-bold text-slate-700">
            <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse"></span>
            <span>कुल सक्रिय अर्डरहरू: <strong>{toNepaliDigits(activeOrdersCount)}</strong></span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200/60 text-xs font-bold text-blue-800">
            <span>डिजाइन: <strong>{toNepaliDigits(getStageOrders('design').length)}</strong></span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200/60 text-xs font-bold text-teal-800">
            <span>प्रेस: <strong>{toNepaliDigits(getStageOrders('print').length)}</strong></span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-purple-50 border border-purple-200/60 text-xs font-bold text-purple-800">
            <span>फिनिसिङ: <strong>{toNepaliDigits(getStageOrders('post_print').length)}</strong></span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200/60 text-xs font-bold text-emerald-800">
            <span>सम्पन्न: <strong>{toNepaliDigits(completedOrdersCount)}</strong></span>
          </div>
        </div>

        {/* In-Map Search Input */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="अर्डर नं., काम वा ग्राहकबाट खोज्नुहोस्..."
            className="w-full text-xs sm:text-sm pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 placeholder:font-normal hover:bg-slate-50 hover:border-slate-300 focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600 shadow-xs transition-all"
          />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2 ROWS x 2 COLUMNS STAGES GRID (उत्पादन चरणहरू - २ स्तम्भ x २ पङ्क्ति)      */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 w-full">
        {PRODUCTION_STAGES.map((stage) => {
          const stageOrders = getStageOrders(stage.code);

          return (
            <div
              key={stage.key}
              className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden flex flex-col min-h-[460px]"
            >
              {/* Stage Header Banner */}
              <div
                className={`p-4 border-b flex items-center justify-between ${stage.headerBg}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-white shadow-xs border border-slate-200 flex items-center justify-center font-black text-slate-800 text-sm">
                    {stage.stepNumber}
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                      {stage.icon}
                      <span>{stage.name}</span>
                    </h3>
                    <p className="text-[11px] text-slate-600 mt-0.5 font-medium">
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
              <div className="p-4 flex-1 overflow-y-auto max-h-[580px] bg-slate-50/50">
                {loadingOrders ? (
                  <div className="py-16 text-center text-xs text-slate-400 font-medium">
                    {t.common.loading}
                  </div>
                ) : stageOrders.length === 0 ? (
                  <div className="py-20 text-center text-xs text-slate-400 font-medium px-4 border-2 border-dashed border-slate-200 bg-white/70 rounded-xl">
                    <CheckCircle2 className="w-7 h-7 mx-auto text-slate-300 mb-2" />
                    <p className="font-bold text-slate-700">
                      यस चरणमा हाल कुनै सक्रिय अर्डर छैन।
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      अघिल्लो चरणबाट अर्डर पठाउँदा वा नयाँ अर्डर सुरु गर्दा यहाँ सूचीकृत हुन्छ।
                    </p>
                  </div>
                ) : (
                  /* 2-column card grid inside each stage for wider cards */
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {stageOrders.map((order) => {
                      const due = getDueTiming(order.deliveryDate);

                      return (
                        <Card
                          key={order.id}
                          className="p-3.5 border border-slate-200 hover:border-teal-500 transition-all bg-white shadow-xs rounded-xl flex flex-col justify-between space-y-3 group"
                        >
                          {/* Card Top: Order Number, Tracking, & Priority */}
                          <div>
                            <div className="flex items-center justify-between gap-1 mb-1.5">
                              <span className="font-mono text-xs font-black text-teal-700">
                                {order.orderNumber}
                              </span>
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
                            <h4 className="font-bold text-slate-900 text-sm leading-snug line-clamp-2">
                              {order.jobTitle}
                            </h4>

                            {/* Customer Details */}
                            <div className="flex items-center gap-1.5 text-xs text-slate-600 mt-1.5">
                              <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate font-semibold text-slate-800">{order.customerName}</span>
                              {order.phone && (
                                <span className="text-[10px] text-slate-500 font-mono">
                                  ({order.phone})
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Technical Spec Pill */}
                          <div className="bg-slate-50 p-2 rounded-lg text-xs space-y-1 border border-slate-100">
                            <div className="flex justify-between items-center text-slate-600">
                              <span className="text-slate-500 text-[11px] font-medium">परिमाण:</span>
                              <span className="font-bold text-slate-900">
                                {toNepaliDigits(order.quantity)} थान
                              </span>
                            </div>
                            {order.paperType && (
                              <div className="flex justify-between items-center text-slate-600">
                                <span className="text-slate-500 text-[11px] font-medium">कागज:</span>
                                <span
                                  className="font-semibold text-slate-800 truncate max-w-[130px] text-[11px]"
                                  title={order.paperType}
                                >
                                  {order.paperType}
                                </span>
                              </div>
                            )}
                            <div className="flex justify-between items-center text-slate-600">
                              <span className="text-slate-500 text-[11px] font-medium">कुल रकम:</span>
                              <span className="font-black text-teal-800 text-[11px]">
                                {formatNepaliCurrency(order.totalPrice)}
                              </span>
                            </div>
                          </div>

                          {/* Bottom Row: Due timing and Next Action Button */}
                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1 text-[11px]">
                              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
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
                              className="text-[11px] py-1 px-2.5 h-7 border-teal-600 text-teal-700 hover:bg-teal-50 font-bold"
                            >
                              <span>{stage.nextActionLabel}</span>
                              <ArrowRight className="w-3 h-3 ml-1" />
                            </Button>
                          </div>
                        </Card>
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
