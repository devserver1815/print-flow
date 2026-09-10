import React, { useMemo, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  ArrowLeft,
  Printer,
  Copy,
  Check,
  CheckCircle2,
  Clock,
  Calendar,
  User,
  Phone,
  FileText,
  Layers,
  Palette,
  Scissors,
  CheckCircle,
  AlertCircle,
  Package,
  Share2,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { api, JobOrder, OrderActivity } from '../../services/api';
import { toNepaliDigits } from '../../locales/i18n';
import { ADToBS } from 'bikram-sambat-js';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';

// Stage chain configuration
interface StageStepConfig {
  key: string;
  nameNepali: string;
  nameEnglish: string;
  deptNepali: string;
  deptCode: string;
  icon: React.ElementType;
  description: string;
}

const STAGES: StageStepConfig[] = [
  {
    key: 'नयाँ',
    nameNepali: 'नयाँ अर्डर',
    nameEnglish: 'Order Received',
    deptNepali: 'रिसेप्सन / अर्डर शाखा',
    deptCode: 'reception',
    icon: FileText,
    description: 'अर्डर प्रणालीमा दर्ता भएको छ।',
  },
  {
    key: 'डिजाइन',
    nameNepali: 'डिजाइन',
    nameEnglish: 'Graphic Design',
    deptNepali: 'डिजाइन शाखा',
    deptCode: 'design',
    icon: Palette,
    description: 'लेआउट र प्रि-प्रेस डिजाइन कार्य भइरहेको छ।',
  },
  {
    key: 'प्लेट',
    nameNepali: 'प्लेट मेकिङ',
    nameEnglish: 'CTP Plates',
    deptNepali: 'CTP प्लेट विभाग',
    deptCode: 'plate',
    icon: Layers,
    description: 'कम्प्युटर-टु-प्लेट (CTP) एक्स्पोजर र प्लेट तयारी।',
  },
  {
    key: 'छपाई',
    nameNepali: 'छपाई (प्रेस)',
    nameEnglish: 'Press Printing',
    deptNepali: 'प्रेस / मेसिन शाखा',
    deptCode: 'print',
    icon: Printer,
    description: 'अफसेट वा डिजिटल मेसिनमा छपाई कार्य भइरहेको छ।',
  },
  {
    key: 'फिनिसिङ',
    nameNepali: 'फिनिसिङ',
    nameEnglish: 'Post-Press & Binding',
    deptNepali: 'बाइन्डिङ तथा फिनिसिङ शाखा',
    deptCode: 'post_print',
    icon: Scissors,
    description: 'काट्ने, लेमिनेसन, क्रिजिङ तथा बाइन्डिङ हुँदैछ।',
  },
  {
    key: 'सम्पन्न',
    nameNepali: 'सम्पन्न / तयार',
    nameEnglish: 'Ready / Delivered',
    deptNepali: 'डेलिभरी शाखा',
    deptCode: 'delivery',
    icon: CheckCircle2,
    description: 'उत्पादन पूर्ण भई डेलिभरीका लागि तयार वा हस्तान्तरण भयो।',
  },
];

const formatTimestamp = (dateStr?: string): string => {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return toNepaliDigits(dateStr);
    const isoDateOnly = d.toISOString().split('T')[0];
    const bsDate = ADToBS(isoDateOnly);
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const timeStr = `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
    return `${toNepaliDigits(bsDate)} ${toNepaliDigits(timeStr)}`;
  } catch {
    return toNepaliDigits(dateStr);
  }
};

const getStageBadgeColor = (stage: string): string => {
  switch (stage) {
    case 'नयाँ':
      return 'bg-blue-100 text-blue-800 border-blue-300';
    case 'डिजाइन':
      return 'bg-purple-100 text-purple-800 border-purple-300';
    case 'प्लेट':
      return 'bg-amber-100 text-amber-800 border-amber-300';
    case 'छपाई':
      return 'bg-indigo-100 text-indigo-800 border-indigo-300';
    case 'फिनिसिङ':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    case 'सम्पन्न':
      return 'bg-green-100 text-green-900 border-green-400';
    case 'रद्द':
      return 'bg-rose-100 text-rose-800 border-rose-300';
    default:
      return 'bg-stone-100 text-stone-800 border-stone-300';
  }
};

const activityLabel = (type: string): string => {
  const labels: Record<string, string> = {
    order_created: 'अर्डर दर्ता', ownership_taken: 'काम लिइयो', ownership_dropped: 'काम छोडियो',
    task_assigned: 'काम तोकियो', department_moved: 'अर्को विभागमा पठाइयो', order_completed: 'अर्डर सम्पन्न',
    status_changed: 'स्थिति परिवर्तन', note_added: 'टिप्पणी', dispatch_generated: 'डिस्प्याच तयार',
    pdf_downloaded: 'पीडीएफ डाउनलोड', public_link_viewed: 'सार्वजनिक लिंक हेरियो', auth_failed: 'लगइन असफल',
    partial_dispatched: 'आंशिक ब्याच पठाइयो', partial_received: 'आंशिक ब्याच प्राप्त भयो',
    order_data_normalized: 'मिति सामान्यीकरण',
  };
  return labels[type] || type;
};

export const OrderStatusPage: React.FC = () => {
  const { orderNumber: routeOrderNumber } = useParams<{ orderNumber?: string }>();
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState(routeOrderNumber || '');
  const [copied, setCopied] = useState(false);

  // Active lookup identifier (from route param or defaults)
  const activeIdentifier = routeOrderNumber?.trim() || '';

  // Fetch Order
  const {
    data: order,
    isLoading: isOrderLoading,
    error: orderError,
    refetch: refetchOrder,
  } = useQuery({
    queryKey: ['order-status', activeIdentifier],
    queryFn: () => api.getOrderByNumberOrCode(activeIdentifier),
    enabled: Boolean(activeIdentifier),
    retry: 1,
  });

  // Fetch Activities
  const {
    data: activities = [],
    isLoading: isActivitiesLoading,
  } = useQuery({
    queryKey: ['order-activities', activeIdentifier],
    queryFn: () => api.getOrderActivities(activeIdentifier),
    enabled: Boolean(activeIdentifier),
    retry: 1,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      navigate(`/order-status/${encodeURIComponent(searchInput.trim())}`);
    }
  };

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      const publicUrl = `${window.location.origin}/public/order-status/${encodeURIComponent(activeIdentifier)}`;
      navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const displayStages = useMemo<StageStepConfig[]>(() => {
    if (!order?.workflowTemplate?.steps?.length) return STAGES;
    return [...order.workflowTemplate.steps]
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((step) => ({
        key: step.department?.nameNepali || step.departmentId,
        nameNepali: step.department?.nameNepali || 'विभाग',
        nameEnglish: '',
        deptNepali: step.department?.nameNepali || 'विभाग',
        deptCode: step.department?.code || step.departmentId,
        icon: Layers,
        description: 'कार्यप्रवाहमा परिभाषित उत्पादन चरण।',
      }));
  }, [order]);
  const currentStageIndex = order
    ? order.status === 'completed'
      ? Math.max(0, displayStages.length - 1)
      : Math.max(0, displayStages.findIndex((stage) => stage.deptCode === order.currentDepartmentCode))
    : 0;
  const isCancelled = order?.stage === 'रद्द';

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900 font-sans print:bg-white print:p-0">
      {/* ------------------------------------------------------------- */}
      {/* TOP NAVIGATION / BRAND HEADER                                  */}
      {/* ------------------------------------------------------------- */}
      <header className="bg-stone-900 text-white border-b border-stone-800 sticky top-0 z-30 shadow-sm print:hidden">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/orders"
              className="flex items-center gap-2 hover:text-stone-300 transition-colors text-sm font-semibold"
              title="अर्डर सूचीमा फर्कनुहोस्"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">अर्डरहरू</span>
            </Link>
            <div className="h-4 w-px bg-stone-700" />
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded bg-teal-600 flex items-center justify-center font-black text-white text-sm">
                P
              </div>
              <div>
                <h1 className="text-sm sm:text-base font-bold tracking-tight">
                  प्रिन्टफ्लो · अर्डर स्थिति ट्र्याकिङ
                </h1>
                <p className="text-[10px] text-stone-400">
                  Real-time Job Order Tracking & Timeline
                </p>
              </div>
            </div>
          </div>

          {/* Quick search in header */}
          <form onSubmit={handleSearch} className="flex items-center gap-1.5 flex-1 max-w-sm ml-auto">
            <div className="relative w-full">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="अर्डर नं. खोज्नुहोस् (उदा. PF-२०८१-५३५)..."
                className="w-full bg-stone-800 text-stone-100 text-xs pl-8 pr-3 py-1.5 rounded border border-stone-700 focus:outline-none focus:border-teal-500 placeholder:text-stone-500"
              />
            </div>
            <button
              type="submit"
              className="bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold px-3 py-1.5 rounded transition-colors shrink-0"
            >
              ट्र्याक
            </button>
          </form>
        </div>
      </header>

      {/* ------------------------------------------------------------- */}
      {/* MAIN CONTENT CONTAINER                                         */}
      {/* ------------------------------------------------------------- */}
      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* If no order number entered yet */}
        {!activeIdentifier && (
          <div className="max-w-lg mx-auto my-12 p-8 bg-white border border-stone-300 rounded shadow-sm text-center space-y-4">
            <div className="w-12 h-12 bg-teal-100 text-teal-700 rounded-full flex items-center justify-center mx-auto">
              <Search className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-stone-900">
              अर्डर नम्बर वा ट्र्याकिङ कोड प्रविष्ट गर्नुहोस्
            </h2>
            <p className="text-xs text-stone-600">
              भौतिक अर्डर भौचरको QR कोड स्क्यान गरेर वा अर्डर नम्बर प्रविष्ट गरेर उत्पादनको प्रत्यक्ष स्थिति हेर्न सक्नुहुन्छ।
            </p>
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="उदा. PF-२०८१-५३५"
                className="flex-1 border border-stone-400 px-3 py-2 text-sm rounded focus:outline-none focus:border-teal-600"
              />
              <Button variant="primary" type="submit">
                स्थिति हेर्नुहोस्
              </Button>
            </form>
          </div>
        )}

        {/* Loading state */}
        {activeIdentifier && isOrderLoading && (
          <div className="p-12 text-center bg-white border border-stone-200 rounded shadow-sm space-y-3">
            <div className="w-8 h-8 border-3 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-medium text-stone-600">
              अर्डर जानकारी लोड हुँदैछ ({activeIdentifier})...
            </p>
          </div>
        )}

        {/* Error / Not Found state */}
        {activeIdentifier && !isOrderLoading && (orderError || !order) && (
          <div className="p-8 text-center bg-white border border-rose-200 rounded shadow-sm space-y-4">
            <div className="w-12 h-12 bg-rose-100 text-rose-700 rounded-full flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-stone-900">
              अर्डर फेला परेन (Order Not Found)
            </h3>
            <p className="text-xs text-stone-600 max-w-md mx-auto">
              प्रविष्ट गरिएको अर्डर नम्बर <strong>"{activeIdentifier}"</strong> प्रणालीमा उपलब्ध छैन वा टाइप गर्दा गल्ती भएको हुन सक्छ।
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setSearchInput('');
                  navigate('/order-status');
                }}
              >
                पुनः खोज्नुहोस्
              </Button>
              <Button variant="primary" onClick={() => navigate('/orders')}>
                अर्डर सूचीमा जानुहोस्
              </Button>
            </div>
          </div>
        )}

        {/* Order Details Found */}
        {order && (
          <>
            {/* ------------------------------------------------------------- */}
            {/* 1. HERO SUMMARY CARD                                          */}
            {/* ------------------------------------------------------------- */}
            <div className="bg-white border border-stone-300 rounded shadow-xs overflow-hidden">
              {/* Header banner */}
              <div className="p-4 sm:p-5 border-b border-stone-200 bg-gradient-to-r from-stone-50 via-white to-stone-50 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                      अर्डर नं.
                    </span>
                    <span className="text-lg sm:text-2xl font-black font-mono tracking-wider text-stone-950">
                      {order.orderNumber}
                    </span>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${getStageBadgeColor(
                        order.stage
                      )}`}
                    >
                      ● {order.stage}
                    </span>
                    {isCancelled && (
                      <span className="text-xs px-2 py-0.5 rounded bg-rose-600 text-white font-bold">
                        अर्डर रद्द गरिएको
                      </span>
                    )}
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-stone-900 mt-1">
                    {order.jobTitle || 'शीर्षक विनाको अर्डर'}
                  </h2>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 print:hidden">
                  <button
                    onClick={handleCopyLink}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold rounded shadow-2xs transition-colors"
                    title="ट्र्याकिङ लिङ्क प्रतिलिपि गर्नुहोस्"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'प्रतिलिपि भयो' : 'लिङ्क सेयर'}</span>
                  </button>

                  <button
                    onClick={() => window.print()}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold rounded shadow-2xs transition-colors"
                    title="स्थिति प्रिन्ट गर्नुहोस्"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>प्रिन्ट</span>
                  </button>
                </div>
              </div>

              {/* Order Meta Grid */}
              <div className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs border-b border-stone-200 bg-white">
                <div className="space-y-1">
                  <span className="text-[10px] text-stone-500 font-semibold block uppercase">
                    ग्राहक (Customer)
                  </span>
                  <div className="font-bold text-stone-900 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    <span className="truncate">
                      {order.customerName ||
                        order.customer?.companyName ||
                        order.customer?.contactPerson ||
                        '—'}
                    </span>
                  </div>
                  {(order.phone || order.customer?.mobile) && (
                    <div className="text-[11px] text-stone-600 flex items-center gap-1">
                      <Phone className="w-3 h-3 text-stone-400" />
                      <span>{toNepaliDigits(order.phone || order.customer?.mobile)}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] text-stone-500 font-semibold block uppercase">
                    संख्या र कागज (Specs)
                  </span>
                  <div className="font-bold text-stone-900 flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    <span>
                      {toNepaliDigits(order.quantity)} {order.extraProductionDetails?.unit || 'थान'}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-600 truncate">
                    {order.paperType || '—'}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] text-stone-500 font-semibold block uppercase">
                    अर्डर दर्ता मिति (Ordered)
                  </span>
                  <div className="font-semibold text-stone-900 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    <span>{formatTimestamp(order.createdAt)}</span>
                  </div>
                  <div className="text-[11px] text-stone-500">
                    प्राथमिकता: <strong>{order.priority || 'standard'}</strong>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] text-stone-500 font-semibold block uppercase">
                    बुझाउनुपर्ने मिति (Delivery Due)
                  </span>
                  <div className="font-bold text-rose-800 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>
                      {order.deliveryDate
                        ? toNepaliDigits(order.deliveryDate)
                        : 'तोकिएको छैन'}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-600">
                    हालको शाखा: <strong>{displayStages[currentStageIndex]?.deptNepali || order.currentDepartmentCode || '—'}</strong>
                  </div>
                </div>
              </div>

              {/* QR Verification Bar */}
              <div className="p-3 bg-stone-50 flex items-center justify-between text-xs gap-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-teal-600" />
                  <span className="text-[11px] text-stone-600">
                    आधिकारिक प्रिन्टफ्लो डिजिटल अर्डर प्रमाणीकरण प्रणाली (Verified PrintFlow Voucher)
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] text-stone-500 font-semibold">
                    {order.trackingCode ? `ट्र्याकिङ: ${order.trackingCode}` : order.orderNumber}
                  </span>
                </div>
              </div>
            </div>

            {/* ------------------------------------------------------------- */}
            {/* 2. TIMELINE CHAIN (STAGE STEPPER)                             */}
            {/* ------------------------------------------------------------- */}
            <div className="bg-white border border-stone-300 rounded shadow-xs p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-stone-900 flex items-center gap-2">
                    <span>उत्पादन चरण प्रगति (Production Progress Chain)</span>
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    अर्डर सिर्जनादेखि अन्तिम डेलिभरीसम्मको क्रमबद्ध कार्य चरणहरू
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold text-stone-500 block uppercase">
                    प्रगति स्थिति
                  </span>
                  <span className="text-xs font-black text-teal-700">
                    {toNepaliDigits(Math.min(100, Math.round(((currentStageIndex + (order.status === 'completed' ? 1 : 0.5)) / displayStages.length) * 100)))}% सम्पन्न
                  </span>
                </div>
              </div>

              {/* Horizontal Stepper (Desktop & Tablet) */}
              <div className="hidden md:block pt-4 pb-2">
                <div className="relative flex items-center justify-between">
                  {/* Background connector line */}
                  <div className="absolute left-6 right-6 top-6 h-1 bg-stone-200 -z-0" />
                  
                  {/* Active progress connector line */}
                  <div
                    className="absolute left-6 top-6 h-1 bg-teal-600 transition-all duration-500 -z-0"
                    style={{
                      width: `${displayStages.length > 1 ? (currentStageIndex / (displayStages.length - 1)) * 100 : 100}%`,
                    }}
                  />

                  {displayStages.map((step, idx) => {
                    const isPassed = idx < currentStageIndex || order.stage === 'सम्पन्न';
                    const isCurrent = idx === currentStageIndex && order.stage !== 'सम्पन्न';
                    const IconComponent = step.icon;

                    return (
                      <div key={step.key} className="flex flex-col items-center relative z-10 w-28 text-center">
                        {/* Circle node */}
                        <div
                          className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200 ${
                            isPassed
                              ? 'bg-teal-600 text-white shadow-xs'
                              : isCurrent
                              ? 'bg-white border-3 border-teal-600 text-teal-700 shadow-md ring-4 ring-teal-100 animate-pulse'
                              : 'bg-white border-2 border-stone-300 text-stone-400'
                          }`}
                        >
                          {isPassed ? (
                            <Check className="w-5 h-5 stroke-[2.5]" />
                          ) : (
                            <IconComponent className="w-5 h-5" />
                          )}
                        </div>

                        {/* Stage title */}
                        <div className="mt-2.5 space-y-0.5">
                          <span
                            className={`text-xs font-bold block ${
                              isCurrent
                                ? 'text-teal-900 font-extrabold'
                                : isPassed
                                ? 'text-stone-900'
                                : 'text-stone-400'
                            }`}
                          >
                            {step.nameNepali}
                          </span>
                          <span className="text-[10px] text-stone-500 block leading-tight">
                            {step.deptNepali}
                          </span>
                        </div>

                        {/* Current badge */}
                        {isCurrent && (
                          <span className="mt-1 bg-teal-600 text-white text-[9px] font-bold px-1.5 py-0.2 rounded-full shadow-2xs">
                            हालको कार्य
                          </span>
                        )}
                        {isPassed && idx === displayStages.length - 1 && (
                          <span className="mt-1 bg-green-600 text-white text-[9px] font-bold px-1.5 py-0.2 rounded-full shadow-2xs">
                            सम्पन्न
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Vertical Stepper (Mobile) */}
              <div className="block md:hidden space-y-3 pt-2">
                {displayStages.map((step, idx) => {
                  const isPassed = idx < currentStageIndex || order.stage === 'सम्पन्न';
                  const isCurrent = idx === currentStageIndex && order.stage !== 'सम्पन्न';
                  const IconComponent = step.icon;

                  return (
                    <div
                      key={step.key}
                      className={`flex items-start gap-3 p-3 rounded border transition-colors ${
                        isCurrent
                          ? 'bg-teal-50/70 border-teal-400'
                          : isPassed
                          ? 'bg-white border-stone-200'
                          : 'bg-stone-50/50 border-stone-200 opacity-60'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                          isPassed
                            ? 'bg-teal-600 text-white'
                            : isCurrent
                            ? 'bg-white border-2 border-teal-600 text-teal-700 ring-2 ring-teal-200'
                            : 'bg-white border border-stone-300 text-stone-400'
                        }`}
                      >
                        {isPassed ? <Check className="w-4 h-4 stroke-[2.5]" /> : <IconComponent className="w-4 h-4" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-stone-900">
                            {step.nameNepali} ({step.nameEnglish})
                          </span>
                          {isCurrent && (
                            <span className="bg-teal-600 text-white text-[9px] font-bold px-1.5 py-0.2 rounded-full">
                              चालु
                            </span>
                          )}
                          {isPassed && (
                            <span className="text-teal-700 text-[10px] font-semibold flex items-center gap-0.5">
                              <CheckCircle className="w-3 h-3" /> सम्पन्न
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-600 mt-0.5">{step.deptNepali}</p>
                        <p className="text-[10px] text-stone-500 mt-0.5">{step.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ------------------------------------------------------------- */}
            {/* 3. ACTIVITY LOG & QR CODE DUAL COLUMN                         */}
            {/* ------------------------------------------------------------- */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left 2 Cols: Activity Timeline Logs */}
              <div className="lg:col-span-2 bg-white border border-stone-300 rounded shadow-xs p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-stone-700" />
                    <h3 className="text-sm font-bold text-stone-900">
                      क्रियाकलाप तथा समयतालिका इतिहास (Activity History Log)
                    </h3>
                  </div>
                  <span className="text-[11px] text-stone-500">
                    कुल रेकर्ड: {toNepaliDigits(activities.length)}
                  </span>
                </div>

                {/* Timeline events */}
                <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-stone-200">
                  {/* Render activities from DB (latest on top) */}
                  {[...activities]
                    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                    .map((act, index) => (
                    <div key={act.id || index} className="relative group">
                      {/* Timeline dot */}
                      <div className="absolute -left-6 top-0.5 w-4 h-4 rounded-full bg-teal-600 border-2 border-white shadow-2xs" />

                      <div className="bg-stone-50 border border-stone-200 p-3 rounded space-y-1.5 hover:border-stone-400 transition-colors">
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-stone-900">
                              {act.departmentRecord?.nameNepali || act.department || 'विभाग'}
                            </span>
                            {act.activityType && (
                              <span className="bg-stone-200 text-stone-700 px-1.5 py-0.2 rounded text-[9px] font-semibold">
                                {activityLabel(act.activityType)}
                              </span>
                            )}
                          </div>
                          <span className="text-stone-500 font-mono text-[10px]">
                            {formatTimestamp(act.createdAt)}
                          </span>
                        </div>

                        <p className="text-xs text-stone-800 font-medium">
                          {act.message}
                        </p>

                        {act.assignedEmployee && (
                          <p className="text-[10px] font-semibold text-teal-700">
                            जिम्मेवार: {act.assignedEmployee.nameNepali}
                          </p>
                        )}

                        {(act.fromStatus || act.toStatus) && (
                          <div className="flex items-center gap-1 text-[10px] text-stone-500">
                            <span>स्थिति:</span>
                            {act.fromStatus && (
                              <span className="line-through">{act.fromStatus}</span>
                            )}
                            {act.fromStatus && act.toStatus && <span>→</span>}
                            {act.toStatus && (
                              <span className="font-bold text-teal-800">{act.toStatus}</span>
                            )}
                          </div>
                        )}

                        {act.actorName && (
                          <div className="text-[10px] text-stone-500 flex items-center gap-1 pt-0.5">
                            <User className="w-3 h-3 text-stone-400" />
                            <span>प्रक्रियाकर्ता: {act.actorName}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                </div>
              </div>

              {/* Right Col: QR Code card & Quick Help */}
              <div className="space-y-4">
                {/* QR Code Voucher Card */}
                <div className="bg-white border border-stone-300 rounded shadow-xs p-5 text-center space-y-4">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-stone-600">
                      प्रत्यक्ष स्थिति QR कोड
                    </h4>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      मोबाइल क्यामेराबाट स्क्यान गरी सिधै यो पृष्ठ हेर्नुहोस्
                    </p>
                  </div>

                  <div className="p-3 bg-stone-50 border border-stone-200 inline-block rounded shadow-2xs">
                    <QRCodeSVG
                      value={typeof window !== 'undefined' ? `${window.location.origin}/public/order-status/${encodeURIComponent(order.orderNumber)}` : ''}
                      size={140}
                      level="H"
                      includeMargin={false}
                    />
                  </div>

                  <div className="space-y-1 text-xs">
                    <div className="font-mono font-black text-stone-900 text-sm">
                      {order.orderNumber}
                    </div>
                    <div className="text-[11px] text-stone-500 truncate">
                      {order.jobTitle}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-stone-200 flex flex-col gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCopyLink}
                      className="w-full justify-center text-xs"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-green-600" />
                          लिङ्क प्रतिलिपि भयो!
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5" />
                          ट्र्याकिङ लिङ्क कपी गर्नुहोस्
                        </>
                      )}
                    </Button>

                    <Link
                      to="/orders"
                      className="w-full py-1.5 text-center text-xs font-medium text-teal-700 hover:text-teal-900 transition-colors"
                    >
                      ← सबै अर्डर सूचीमा फर्कनुहोस्
                    </Link>
                  </div>
                </div>

                {/* Help / Support box */}
                <div className="bg-stone-50 border border-stone-200 rounded p-4 text-xs space-y-2 text-stone-600">
                  <div className="font-bold text-stone-900 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-teal-700" />
                    <span>सहायता तथा सोधपुछ</span>
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    अर्डरमा केही परिमार्जन वा विशेष जानकारी चाहिएमा हाम्रो ग्राहक सेवा शाखामा अर्डर नम्बर <strong>{order.orderNumber}</strong> उल्लेख गरी सम्पर्क गर्नुहोला।
                  </p>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
};
