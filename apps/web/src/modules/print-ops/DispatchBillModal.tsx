import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  FileDown,
  Image as ImageIcon,
  Loader2,
  Plus,
  Printer,
  Save,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { ADToBS } from 'bikram-sambat-js';
import { api, DispatchItem, DispatchOrder, JobOrder } from '../../services/api';
import { toNepaliDigits } from '../../locales/i18n';
import { Button } from '../../components/Button';
import { useAuth } from '../../context/AuthContext';

interface DispatchBillModalProps {
  order: JobOrder;
  existingDispatch?: DispatchOrder | null;
  readOnly?: boolean;
  autoDownloadPdf?: boolean;
  onClose: () => void;
  onSaved?: (dispatch: DispatchOrder) => void;
}

export const DispatchBillModal: React.FC<DispatchBillModalProps> = ({
  order,
  existingDispatch,
  readOnly,
  autoDownloadPdf,
  onClose,
  onSaved,
}) => {
  const [createdDispatch, setCreatedDispatch] = useState<DispatchOrder | null>(existingDispatch || null);
  const isDispatched = Boolean(existingDispatch || createdDispatch);
  const isReadOnly = readOnly ?? isDispatched;
  const { user } = useAuth();
  const billRef = useRef<HTMLDivElement>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Auto download trigger if opened via download action button
  useEffect(() => {
    if (autoDownloadPdf) {
      const timer = setTimeout(() => {
        handleDownloadPdf();
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [autoDownloadPdf]);

  // Initialize initial form state
  const todayBs = ADToBS(new Date().toISOString().slice(0, 10));

  // Determine initial items from existing dispatch, order productionItems, or generic
  const initialItems = (): DispatchItem[] => {
    if (existingDispatch?.items && existingDispatch.items.length > 0) {
      return existingDispatch.items;
    }
    const orderItems = order.productionItems || order.extraProductionDetails?.rows || [];
    if (Array.isArray(orderItems) && orderItems.length > 0) {
      const valid = orderItems.filter((it: any) => it.description || it.title || it.product);
      if (valid.length > 0) {
        return valid.map((it: any, index: number) => ({
          sn: index + 1,
          product: it.description || it.title || it.product || order.jobTitle,
          quantity: it.quantity || order.quantity,
          unit: it.unit || 'थान',
          rate: '',
          amount: '',
          remarks: it.remarks || '',
        }));
      }
    }
    return [
      {
        sn: 1,
        product: order.jobTitle,
        quantity: order.quantity,
        unit: order.extraProductionDetails?.measurementUnit || 'थान',
        rate: '',
        amount: '',
        remarks: '',
      },
    ];
  };

  const [billNumber, setBillNumber] = useState(existingDispatch?.dispatchNumber || '');
  const [dispatchDate, setDispatchDate] = useState(existingDispatch?.dispatchDate || todayBs);
  const [createdByName, setCreatedByName] = useState(
    existingDispatch?.createdByName || user?.nameNepali || 'प्रशासक'
  );
  const [validUpto, setValidUpto] = useState(
    existingDispatch?.notes || order.deliveryDate ? toNepaliDigits(order.deliveryDate || '') : todayBs
  );
  const [transportMode, setTransportMode] = useState(existingDispatch?.transportMode || 'सडक (Road)');
  const [approxDistance, setApproxDistance] = useState(existingDispatch?.approxDistance || '५ कि.मि.');
  const [transactionType, setTransactionType] = useState(
    existingDispatch?.transactionType || 'सामान आपूर्ति (Supply)'
  );
  const [documentDetails, setDocumentDetails] = useState(
    existingDispatch?.documentDetails || `अर्डर नं: ${order.orderNumber}`
  );

  // From Address
  const [fromName, setFromName] = useState(existingDispatch?.fromName || 'प्रिन्टफ्लो डिजिटल प्रेस');
  const [fromPan, setFromPan] = useState(existingDispatch?.fromPan || '६००००००००');
  const [fromAddress, setFromAddress] = useState(existingDispatch?.fromAddress || 'काठमाडौं, नेपाल');
  const [fromDispatchFrom, setFromDispatchFrom] = useState(
    existingDispatch?.fromDispatchFrom || 'मुख्य शाखा, काठमाडौं'
  );

  // To Address
  const [toName, setToName] = useState(
    existingDispatch?.toName || order.customerName || order.customer?.companyName || ''
  );
  const [toPan, setToPan] = useState(existingDispatch?.toPan || order.customer?.pan || '');
  const [toAddress, setToAddress] = useState(
    existingDispatch?.toAddress || order.customer?.address || 'काठमाडौं'
  );
  const [toShipTo, setToShipTo] = useState(
    existingDispatch?.toShipTo || order.customer?.address || 'काठमाडौं'
  );

  // Transportation & Vehicle Details
  const [transportIdName, setTransportIdName] = useState(
    existingDispatch?.transportIdName || 'स्थानीय ढुवानी'
  );
  const [transportDocNo, setTransportDocNo] = useState(
    existingDispatch?.transportDocNo || order.orderNumber
  );
  const [vehicleNumber, setVehicleNumber] = useState(existingDispatch?.vehicleNumber || '');
  const [driverName, setDriverName] = useState(existingDispatch?.driverName || '');
  const [driverPhone, setDriverPhone] = useState(existingDispatch?.driverPhone || '');

  // Signatures
  const [receiverSignatureName, setReceiverSignatureName] = useState(
    existingDispatch?.receiverSignatureName || ''
  );
  const [authorizedSignatureName, setAuthorizedSignatureName] = useState(
    existingDispatch?.authorizedSignatureName || user?.nameNepali || 'अधिकारिक प्रतिनिधि'
  );

  // Goods Items
  const [items, setItems] = useState<DispatchItem[]>(initialItems());

  // Determine order type: Product Order vs Print Order
  const isProductOrder =
    order.extraProductionDetails?.templateType === 'product-order' ||
    order.paperType === 'सामान / स्टोर आपूर्ति' ||
    Boolean(order.orderNumber?.startsWith('PRD'));

  // Multi-company selection
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(
    existingDispatch?.companyId || order.companyId || ''
  );

  // Fetch companies list, company info fallback, and company-specific dispatch number preview
  const { data: companies = [] } = useQuery({
    queryKey: ['companies'],
    queryFn: api.getCompanies,
    staleTime: 60_000,
  });

  const { data: companyInfo } = useQuery({
    queryKey: ['company-info'],
    queryFn: api.getCompanyInfo,
    staleTime: 60_000,
  });

  const { data: dispatchPreview } = useQuery({
    queryKey: ['dispatch-number-preview', selectedCompanyId || 'default'],
    queryFn: () => api.getDispatchNumberPreview(selectedCompanyId || undefined),
    enabled: !isDispatched,
  });

  // Select default company when companies list loads
  useEffect(() => {
    if (!isDispatched && companies.length > 0 && !selectedCompanyId) {
      const def = companies.find((c) => c.isDefault) || companies[0];
      if (def) {
        setSelectedCompanyId(def.id);
        setFromName(def.name);
        setFromPan(def.pan || def.vat || '');
        setFromAddress(def.address || '');
        setFromDispatchFrom(def.dispatchFrom || '');
        if (def.authorizedSignatoryName && (!user?.nameNepali || user.nameNepali === 'प्रशासक')) {
          setAuthorizedSignatureName(def.authorizedSignatoryName);
        }
      }
    }
  }, [companies, isDispatched, selectedCompanyId, user?.nameNepali]);

  // Fallback to legacy companyInfo if companies list is empty
  useEffect(() => {
    if (!isDispatched && companies.length === 0 && companyInfo) {
      if (companyInfo.company_name) setFromName(companyInfo.company_name);
      if (companyInfo.pan) setFromPan(companyInfo.pan);
      if (companyInfo.address) setFromAddress(companyInfo.address);
      if (companyInfo.dispatch_from) setFromDispatchFrom(companyInfo.dispatch_from);
      if (companyInfo.authorized_signatory_name && (!user?.nameNepali || user.nameNepali === 'प्रशासक')) {
        setAuthorizedSignatureName(companyInfo.authorized_signatory_name);
      }
    }
  }, [companies.length, companyInfo, isDispatched, user?.nameNepali]);

  const handleSelectCompany = (companyId: string) => {
    setSelectedCompanyId(companyId);
    const comp = companies.find((c) => c.id === companyId);
    if (comp) {
      setFromName(comp.name);
      setFromPan(comp.pan || comp.vat || '');
      setFromAddress(comp.address || '');
      setFromDispatchFrom(comp.dispatchFrom || '');
      if (comp.authorizedSignatoryName && (!user?.nameNepali || user.nameNepali === 'प्रशासक')) {
        setAuthorizedSignatureName(comp.authorizedSignatoryName);
      }
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    document.body.classList.add('has-app-modal');
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = 'unset';
      document.body.classList.remove('has-app-modal');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  // Compute total quantity
  const totalQuantity = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

  const handleItemChange = (index: number, field: keyof DispatchItem, val: any) => {
    setItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: val };
      return next;
    });
  };

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        sn: prev.length + 1,
        product: '',
        quantity: 1,
        unit: 'थान',
        rate: '',
        amount: '',
        remarks: '',
      },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index).map((it, idx) => ({ ...it, sn: idx + 1 })));
  };

  // Save and generate dispatch ("चलानी गर्नुहोस्")
  const handleDispatch = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    setSaveSuccess(null);
    try {
      const payload: Partial<DispatchOrder> = {
        companyId: selectedCompanyId || undefined,
        dispatchNumber: billNumber || undefined,
        dispatchDate,
        createdByName,
        transportMode,
        approxDistance,
        transactionType,
        documentDetails,
        fromName,
        fromPan,
        fromAddress,
        fromDispatchFrom,
        toName,
        toPan,
        toAddress,
        toShipTo,
        transportIdName,
        transportDocNo,
        vehicleNumber,
        driverName,
        driverPhone,
        receiverSignatureName,
        authorizedSignatureName,
        items,
        totalQuantity,
      };

      const saved = await api.createDispatchOrder(order.id, payload);
      setCreatedDispatch(saved);
      setBillNumber(saved.dispatchNumber);
      const isComplete = totalQuantity >= Number(order.quantity);
      setSaveSuccess(
        isComplete
          ? `चलानी (${saved.dispatchNumber}) सफलतापूर्वक जारी भयो र अर्डर सम्पन्न गरियो। अब PDF/PNG डाउनलोड वा प्रिन्ट गर्न सक्नुहुन्छ।`
          : `आंशिक चलानी (${saved.dispatchNumber}) जारी भयो (परिमाण: ${totalQuantity}/${order.quantity})। अब PDF/PNG डाउनलोड वा प्रिन्ट गर्न सक्नुहुन्छ।`
      );
      onSaved?.(saved);
    } catch (err: any) {
      console.error('Error saving dispatch order:', err);
      setErrorMsg(err.message || 'चलानी जारी गर्न सकिएन।');
    } finally {
      setIsSaving(false);
    }
  };

  // PDF Generation via jsPDF / html-to-image
  const handleDownloadPdf = async () => {
    if (!billRef.current || isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    try {
      const element = billRef.current;
      const dataUrl = await toPng(element, {
        quality: 0.98,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
      });
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pdfWidth = pdf.internal.pageSize.getWidth(); // 210mm
      const pdfHeight = pdf.internal.pageSize.getHeight(); // 297mm
      const marginX = 8; // 8mm safe left/right margin
      const marginY = 8; // 8mm safe top/bottom margin
      const contentWidth = pdfWidth - marginX * 2; // 194mm

      const img = new Image();
      img.src = dataUrl;
      await new Promise((resolve) => {
        img.onload = resolve;
      });

      const calculatedHeight = (img.height * contentWidth) / img.width;
      const maxAvailableHeight = pdfHeight - marginY * 2; // 281mm

      if (calculatedHeight <= maxAvailableHeight) {
        // Fits comfortably on single page with safe margins
        pdf.addImage(dataUrl, 'PNG', marginX, marginY, contentWidth, calculatedHeight, undefined, 'FAST');
      } else {
        // Scale down proportionally so nothing is cut off at the bottom either
        const scale = Math.min(contentWidth / img.width, maxAvailableHeight / img.height);
        const renderW = img.width * scale;
        const renderH = img.height * scale;
        const xOffset = (pdfWidth - renderW) / 2;
        pdf.addImage(dataUrl, 'PNG', xOffset, marginY, renderW, renderH, undefined, 'FAST');
      }

      const fileName = `Dispatch_${billNumber || order.orderNumber}.pdf`;
      pdf.save(fileName);
      setSaveSuccess(`PDF सुरक्षित भयो: ${fileName}`);
      setTimeout(() => setSaveSuccess(null), 4000);
    } catch (err) {
      console.error('PDF export error:', err);
      window.print();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // PNG Image Download
  const handleDownloadImage = async () => {
    if (!billRef.current || isGeneratingImage) return;
    setIsGeneratingImage(true);
    try {
      const dataUrl = await toPng(billRef.current, {
        quality: 0.98,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
      });
      const link = document.createElement('a');
      const fileName = `Dispatch_${billNumber || order.orderNumber}.png`;
      link.download = fileName;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setSaveSuccess(`तस्बिर सुरक्षित भयो: ${fileName}`);
      setTimeout(() => setSaveSuccess(null), 4000);
    } catch (err) {
      console.error('Image export error:', err);
      alert('तस्बिर तयार गर्दा त्रुटि भयो।');
    } finally {
      setIsGeneratingImage(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 overflow-y-auto overflow-x-auto bg-stone-900/80 flex flex-col items-center justify-start p-3 sm:p-6 print:p-0 print:m-0 print:bg-white print:static print:overflow-visible"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Print stylesheet for clean ink-friendly printing with proper margins */}
      <style>{`
        @page {
          size: A4 portrait;
          margin: 8mm 10mm;
        }
        @media print {
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            width: 100% !important;
            height: auto !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          #dispatch-bill-sheet, #dispatch-bill-sheet * {
            visibility: visible !important;
          }
          #dispatch-bill-sheet {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            box-sizing: border-box !important;
            margin: 0 !important;
            padding: 0 !important;
            border: 1.5px solid #000000 !important;
            box-shadow: none !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          .no-print {
            display: none !important;
          }
          input, textarea, select {
            border: none !important;
            background: transparent !important;
            padding: 0 !important;
            box-shadow: none !important;
            outline: none !important;
            font-family: inherit !important;
            font-size: inherit !important;
            font-weight: inherit !important;
            color: #000000 !important;
            appearance: none !important;
          }
          input[type=number]::-webkit-inner-spin-button,
          input[type=number]::-webkit-outer-spin-button {
            -webkit-appearance: none !important;
            margin: 0 !important;
          }
          /* Ensure crisp table lines on paper */
          table, th, td {
            border-color: #000000 !important;
          }
        }
      `}</style>

      {/* Floating Action Toolbar */}
      <div className="no-print w-full max-w-[210mm] min-w-[680px] bg-stone-900 text-white rounded-t border border-stone-700 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xl mb-1.5">
        <div>
          <div className="flex items-center gap-2">
            <Truck size={18} className="text-teal-400" />
            <h2 className="text-sm sm:text-base font-bold text-white">
              डिस्प्याच चलानी बिल (Dispatch Bill)
            </h2>
            <span className="text-[10px] bg-teal-900/70 text-teal-300 px-2 py-0.5 border border-teal-700 font-mono">
              {billNumber || 'नयाँ चलानी'}
            </span>
          </div>
          <p className="text-xs text-stone-400 mt-0.5">
            अर्डर: <span className="text-stone-200 font-bold">{order.orderNumber}</span> ({order.jobTitle})
          </p>
          {saveSuccess && (
            <p className="text-xs text-emerald-400 font-medium mt-1 flex items-center gap-1">
              <CheckCircle2 size={13} /> {saveSuccess}
            </p>
          )}
          {errorMsg && (
            <p className="text-xs text-rose-400 font-medium mt-1">
              त्रुटि: {errorMsg}
            </p>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {!isDispatched ? (
            <Button
              variant="primary"
              size="sm"
              onClick={handleDispatch}
              disabled={isSaving || items.length === 0}
              className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold border-0 shadow-md"
              icon={isSaving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
              title={
                totalQuantity >= Number(order.quantity)
                  ? 'सम्पूर्ण परिमाण चलानि गरी अर्डर सम्पन्न गर्नुहोस्'
                  : `आंशिक परिमाण (${totalQuantity}/${order.quantity}) चलानि गर्नुहोस्`
              }
            >
              {isSaving ? 'चलानि गरिँदैछ...' : 'चलानि गर्नुहोस्'}
            </Button>
          ) : (
            <>
              <span className="text-[11px] font-bold px-2.5 py-1 bg-teal-900/60 text-teal-300 border border-teal-700 font-mono">
                जारी गरिएको चलानी बिल
              </span>

              {/* PDF Download Button - ONLY visible after dispatch creation */}
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadPdf}
                disabled={isGeneratingPdf || isGeneratingImage}
                className="bg-stone-800 text-stone-100 hover:bg-stone-700 border-stone-600"
                icon={isGeneratingPdf ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
              >
                PDF
              </Button>

              {/* Image Download Button - ONLY visible after dispatch creation */}
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadImage}
                disabled={isGeneratingPdf || isGeneratingImage}
                className="bg-stone-800 text-stone-100 hover:bg-stone-700 border-stone-600"
                icon={isGeneratingImage ? <Loader2 size={14} className="animate-spin" /> : <ImageIcon size={14} />}
              >
                PNG
              </Button>

              {/* Print Button - ONLY visible after dispatch creation */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                className="bg-stone-800 text-stone-100 hover:bg-stone-700 border-stone-600"
                icon={<Printer size={14} />}
              >
                प्रिन्ट
              </Button>
            </>
          )}

          {/* Close */}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 transition-colors ml-1 cursor-pointer"
            title="बन्द गर्नुहोस्"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* PRINTABLE DISPATCH BILL (Modeled after reference image)                */}
      {/* ===================================================================== */}
      <div
        id="dispatch-bill-sheet"
        ref={billRef}
        className="w-full max-w-[210mm] min-w-[680px] bg-white border-2 border-stone-900 shadow-2xl text-stone-950 font-sans text-xs leading-tight select-text print:shadow-none print:border-stone-900 print:w-full print:max-w-none print:min-w-0 mb-12 box-border"
      >
        {/* Header Title Bar */}
        <div className="p-4 border-b-2 border-stone-900 flex items-center justify-between">
          <div>
            <div className="text-xs sm:text-sm font-bold text-stone-700 tracking-wide uppercase">
              {fromName || companyInfo?.company_name || 'प्रिन्टफ्लो डिजिटल प्रेस'}
            </div>
            <h1 className="text-2xl font-black tracking-tight text-blue-900 print:text-black">
              चलानी बिल
            </h1>
            <div className="flex items-center gap-1 text-[12px] font-bold text-stone-800 mt-1">
              <span>चलानी नं. :</span>
              {isReadOnly ? (
                <span className="font-mono font-black text-stone-950">
                  {toNepaliDigits(billNumber) || dispatchPreview?.nextNumber || '—'}
                </span>
              ) : (
                <input
                  type="text"
                  value={billNumber}
                  onChange={(e) => setBillNumber(e.target.value)}
                  placeholder={dispatchPreview?.nextNumber || 'स्वचालित {XX {SN} XX}'}
                  className="font-mono font-black text-stone-950 bg-transparent border-b border-dashed border-stone-400 print:border-none print:p-0 focus:border-stone-900 focus:outline-none px-1 py-0 text-xs w-48 hover:border-stone-600 transition-colors"
                  title="चलानी नम्बर (खाली छोडेमा स्वतः जेनेरेट हुनेछ)"
                />
              )}
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold text-stone-800">
              अर्डर नं.: <span className="font-mono">{order.orderNumber}</span>
            </p>
            <p className="text-[11px] text-stone-600 mt-0.5">
              मिति: <span className="font-mono font-semibold">{toNepaliDigits(dispatchDate)}</span>
            </p>
            {(fromPan || companyInfo?.pan) && (
              <p className="text-[10px] text-stone-600 mt-0.5 font-mono">
                प्यान नं.: <span className="font-bold text-stone-900">{fromPan || companyInfo?.pan}</span>
              </p>
            )}
          </div>
        </div>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 1: Address Details                                          */}
        {/* ------------------------------------------------------------------- */}
        <div className="border-b-2 border-stone-900">
          <div className="bg-blue-300 print:bg-stone-200 border-b border-stone-900 px-3 py-1 text-[11px] font-bold text-stone-900 uppercase tracking-wide">
            १. ठेगाना विवरण (Address Details)
          </div>
          <div className="grid grid-cols-2 divide-x divide-stone-900">
            {/* From */}
            <div className="p-3 space-y-2">
              <div className="bg-blue-200 print:bg-stone-100 px-2 py-0.5 font-bold text-[10px] border-b border-stone-400">
                From (पठाउने प्रेषक):
              </div>
              <div className="space-y-1.5 pl-1">
                <div>
                  <span className="text-[10px] text-stone-500">कम्पनी / फर्म:</span>
                  {isReadOnly ? (
                    <div className="font-bold text-stone-950 px-1 py-0.5 break-words whitespace-normal leading-normal">
                      {fromName}
                    </div>
                  ) : companies.length > 0 ? (
                    <div className="space-y-1">
                      <select
                        value={selectedCompanyId}
                        onChange={(e) => handleSelectCompany(e.target.value)}
                        className="w-full font-bold text-stone-950 bg-amber-50/50 border border-stone-300 px-1.5 py-1 text-xs focus:outline-none focus:border-stone-900 rounded-none no-print"
                      >
                        {companies.map((comp) => (
                          <option key={comp.id} value={comp.id}>
                            {comp.name} {comp.pan ? `(PAN: ${comp.pan})` : ''}
                          </option>
                        ))}
                      </select>
                      <div className="hidden print:block font-bold text-stone-950 px-1 py-0.5">
                        {fromName}
                      </div>
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={fromName}
                      onChange={(e) => setFromName(e.target.value)}
                      className="w-full font-bold text-stone-950 bg-transparent px-1.5 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                    />
                  )}
                </div>
                <div>
                  <span className="text-[10px] text-stone-500">स्थायी लेखा नं. (PAN / GSTIN):</span>
                  {isReadOnly ? (
                    <div className="font-mono font-semibold text-stone-950 px-1 py-0.5">
                      {fromPan || '—'}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={fromPan}
                      onChange={(e) => setFromPan(e.target.value)}
                      className="w-full font-mono font-semibold text-stone-950 bg-transparent px-1.5 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                    />
                  )}
                </div>
                <div>
                  <span className="text-[10px] text-stone-500">ठेगाना:</span>
                  {isReadOnly ? (
                    <div className="text-stone-950 px-1 py-0.5 break-words whitespace-normal leading-normal">
                      {fromAddress}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={fromAddress}
                      onChange={(e) => setFromAddress(e.target.value)}
                      className="w-full text-stone-950 bg-transparent px-1.5 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                    />
                  )}
                </div>
                <div>
                  <span className="text-[10px] text-stone-500">::Dispatch From:: (प्रस्थान बिन्दु):</span>
                  {isReadOnly ? (
                    <div className="text-stone-950 px-1 py-0.5 break-words whitespace-normal leading-normal">
                      {fromDispatchFrom}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={fromDispatchFrom}
                      onChange={(e) => setFromDispatchFrom(e.target.value)}
                      className="w-full text-stone-950 bg-transparent px-1.5 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* To */}
            <div className="p-3 space-y-2">
              <div className="bg-blue-200 print:bg-stone-100 px-2 py-0.5 font-bold text-[10px] border-b border-stone-400">
                To (प्राप्तकर्ता / ग्राहक):
              </div>
              <div className="space-y-1.5 pl-1">
                <div>
                  <span className="text-[10px] text-stone-500">ग्राहक / फर्मको नाम:</span>
                  {isReadOnly ? (
                    <div className="font-bold text-stone-950 px-1 py-0.5 break-words whitespace-normal leading-normal">
                      {toName}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={toName}
                      onChange={(e) => setToName(e.target.value)}
                      className="w-full font-bold text-stone-950 bg-transparent px-1.5 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                    />
                  )}
                </div>
                <div>
                  <span className="text-[10px] text-stone-500">स्थायी लेखा नं. (PAN / GSTIN):</span>
                  {isReadOnly ? (
                    <div className="font-mono font-semibold text-stone-950 px-1 py-0.5">
                      {toPan || '—'}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={toPan}
                      onChange={(e) => setToPan(e.target.value)}
                      placeholder="PAN नभएको खण्डमा खाली"
                      className="w-full font-mono font-semibold text-stone-950 bg-transparent px-1.5 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                    />
                  )}
                </div>
                <div>
                  <span className="text-[10px] text-stone-500">ठेगाना:</span>
                  {isReadOnly ? (
                    <div className="text-stone-950 px-1 py-0.5 break-words whitespace-normal leading-normal">
                      {toAddress}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={toAddress}
                      onChange={(e) => setToAddress(e.target.value)}
                      className="w-full text-stone-950 bg-transparent px-1.5 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                    />
                  )}
                </div>
                <div>
                  <span className="text-[10px] text-stone-500">::Ship To:: (डेलिभरी गन्तव्य):</span>
                  {isReadOnly ? (
                    <div className="text-stone-950 px-1 py-0.5 break-words whitespace-normal leading-normal">
                      {toShipTo}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={toShipTo}
                      onChange={(e) => setToShipTo(e.target.value)}
                      className="w-full text-stone-950 bg-transparent px-1.5 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 2: Goods Details (Product Order) OR Order Name (Print Order) */}
        {/* ------------------------------------------------------------------- */}
        {isProductOrder ? (
          <div className="border-b-2 border-stone-900">
            <div className="bg-blue-300 print:bg-stone-200 border-b border-stone-900 px-3 py-1 text-[11px] font-bold text-stone-900 uppercase tracking-wide">
              २. सामग्री विवरण (Goods Details)
            </div>

          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-stone-900 bg-stone-100 text-[11px] font-bold text-stone-900">
                <th className="p-2 border-r border-stone-900 w-12 text-center">क्र.सं. (SN)</th>
                <th className="p-2 border-r border-stone-900">Product Name & Desc (सामग्री / विवरण)</th>
                <th className="p-2 border-r border-stone-900 w-28 text-center">Quantity (परिमाण)</th>
                <th className="p-2 border-r border-stone-900 w-24 text-center">Taxable / Rate (दर)</th>
                <th className="p-2 border-r border-stone-900 w-28 text-center">Amount Rs. (रकम)</th>
                {!isReadOnly && <th className="p-2 w-10 text-center no-print">कार्य</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-900">
              {items.map((item, index) => (
                <tr key={index} className="hover:bg-amber-50/20">
                  <td className="p-1 border-r border-stone-900 text-center font-mono font-bold bg-stone-50/40 text-stone-700">
                    {toNepaliDigits(item.sn || index + 1)}
                  </td>
                  <td className="p-1 border-r border-stone-900">
                    {isReadOnly ? (
                      <div className="px-1.5 py-1 text-xs font-bold text-stone-950 break-words whitespace-normal leading-normal">
                        {item.product}
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={item.product}
                        onChange={(e) => handleItemChange(index, 'product', e.target.value)}
                        placeholder="वस्तुको विवरण..."
                        className="w-full border-0 bg-transparent px-1.5 py-1 text-xs font-bold text-stone-950 focus:outline-none focus:bg-amber-50 rounded-none"
                      />
                    )}
                  </td>
                  <td className="p-1 border-r border-stone-900">
                    <div className="flex items-center justify-center gap-1">
                      <input
                        type="number"
                        min="0"
                        readOnly={isReadOnly}
                        disabled={isReadOnly}
                        value={item.quantity}
                        onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                        className="w-16 border-0 bg-transparent px-1 py-1 font-mono font-black text-center text-stone-950 focus:outline-none focus:bg-amber-50 rounded-none disabled:cursor-default"
                      />
                      <input
                        type="text"
                        readOnly={isReadOnly}
                        disabled={isReadOnly}
                        value={item.unit || 'थान'}
                        onChange={(e) => handleItemChange(index, 'unit', e.target.value)}
                        className="w-10 border-0 bg-transparent px-0.5 py-1 text-[10px] text-center text-stone-600 focus:outline-none focus:bg-amber-50 rounded-none disabled:cursor-default"
                      />
                    </div>
                  </td>
                  {/* Rate is completely blank as requested */}
                  <td className="p-1 border-r border-stone-900 bg-stone-50/20">
                    <input
                      type="text"
                      readOnly={isReadOnly}
                      disabled={isReadOnly}
                      value={item.rate || ''}
                      onChange={(e) => handleItemChange(index, 'rate', e.target.value)}
                      placeholder=""
                      className="w-full border-0 bg-transparent py-1 text-center focus:outline-none focus:bg-amber-50 rounded-none disabled:cursor-default"
                    />
                  </td>
                  {/* Amount is completely blank as requested */}
                  <td className="p-1 border-r border-stone-900 bg-stone-50/20">
                    <input
                      type="text"
                      readOnly={isReadOnly}
                      disabled={isReadOnly}
                      value={item.amount || ''}
                      onChange={(e) => handleItemChange(index, 'amount', e.target.value)}
                      placeholder=""
                      className="w-full border-0 bg-transparent py-1 text-center focus:outline-none focus:bg-amber-50 rounded-none disabled:cursor-default"
                    />
                  </td>
                  {!isReadOnly && (
                    <td className="p-1 text-center no-print">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(index)}
                        disabled={items.length <= 1}
                        className="p-1 text-stone-400 hover:text-rose-600 disabled:opacity-20 cursor-pointer transition-colors"
                        title="पङ्क्ति हटाउनुहोस्"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}

              {/* Merged row with centered add row button just above total row */}
              {!isReadOnly && (
                <tr className="no-print border-t border-stone-900 bg-stone-50 hover:bg-stone-100 transition-colors">
                  <td colSpan={6} className="p-2 text-center">
                    <button
                      type="button"
                      onClick={handleAddItem}
                      className="w-full sm:w-2/3 md:w-1/2 max-w-xl py-2 px-6 bg-white border border-stone-900 text-stone-900 hover:bg-stone-950 hover:text-white transition-all text-xs font-bold tracking-wide inline-flex items-center justify-center gap-2 rounded-none shadow-xs cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>थप सामग्री पङ्क्ति थप्नुहोस् (Add New Row)</span>
                    </button>
                  </td>
                </tr>
              )}
            </tbody>

            {/* Total Footer Row */}
            <tfoot>
              <tr className="border-t-2 border-stone-900 bg-stone-100 font-bold">
                <td colSpan={2} className="p-2 border-r border-stone-900 text-right uppercase tracking-wider text-[11px]">
                  जम्मा परिमाण (Total Shipped Quantity):
                </td>
                <td className="p-2 border-r border-stone-900 text-center font-mono font-black text-sm text-stone-950">
                  {toNepaliDigits(totalQuantity)}
                </td>
                <td className="p-2 border-r border-stone-900 bg-stone-100 text-center text-stone-400 font-normal">
                  —
                </td>
                <td className="p-2 border-r border-stone-900 bg-stone-100 text-center text-stone-400 font-normal">
                  —
                </td>
                {!isReadOnly && <td className="p-2 no-print bg-stone-100"></td>}
              </tr>
            </tfoot>
          </table>
        </div>
        ) : (
          <div className="border-b-2 border-stone-900">
            <div className="bg-blue-300 print:bg-stone-200 border-b border-stone-900 px-3 py-1 text-[11px] font-bold text-stone-900 uppercase tracking-wide">
              २. अर्डरको नाम (Order Name)
            </div>
            <div className="p-3 bg-white flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-[10px] text-stone-500 block">छपाई अर्डरको नाम / शीर्षक:</span>
                <div className="text-sm font-black text-stone-950 mt-0.5">
                  {order.jobTitle}
                </div>
              </div>
              <div className="flex items-center gap-6 text-xs">
                <div>
                  <span className="text-[10px] text-stone-500 block">अर्डर नं.:</span>
                  <span className="font-mono font-bold text-stone-900">{order.orderNumber}</span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-500 block">कागज / माध्यम:</span>
                  <span className="font-semibold text-stone-900">{order.paperType || '—'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-500 block">परिमाण (Quantity):</span>
                  <span className="font-mono font-black text-stone-950">
                    {toNepaliDigits(order.quantity)} {order.extraProductionDetails?.measurementUnit || 'थान'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 3: Transportation Details                                   */}
        {/* ------------------------------------------------------------------- */}
        <div className="border-b-2 border-stone-900">
          <div className="bg-blue-300 print:bg-stone-200 border-b border-stone-900 px-3 py-1 text-[11px] font-bold text-stone-900 uppercase tracking-wide">
            ३. ढुवानी विवरण (Transportation Details)
          </div>
          <div className="grid grid-cols-2 divide-x divide-stone-900 p-2.5 gap-2">
            <div>
              <span className="text-[10px] text-stone-500 block">Transport ID & Name / ढुवानी साधन:</span>
              {isReadOnly ? (
                <div className="font-semibold text-stone-950 py-0.5 break-words">
                  {transportIdName}
                </div>
              ) : (
                <input
                  type="text"
                  value={transportIdName}
                  onChange={(e) => setTransportIdName(e.target.value)}
                  className="w-full font-semibold text-stone-950 bg-transparent px-1.5 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                />
              )}
            </div>
            <div className="pl-2">
              <span className="text-[10px] text-stone-500 block">Transport Doc. No. & Date / कागजात नं. र मिति:</span>
              {isReadOnly ? (
                <div className="font-semibold text-stone-950 py-0.5 break-words">
                  {transportDocNo}
                </div>
              ) : (
                <input
                  type="text"
                  value={transportDocNo}
                  onChange={(e) => setTransportDocNo(e.target.value)}
                  className="w-full font-semibold text-stone-950 bg-transparent px-1.5 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                />
              )}
            </div>
          </div>
        </div>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 4: Vehicle Details                                          */}
        {/* ------------------------------------------------------------------- */}
        <div className="border-b-2 border-stone-900">
          <div className="bg-blue-300 print:bg-stone-200 border-b border-stone-900 px-3 py-1 text-[11px] font-bold text-stone-900 uppercase tracking-wide">
            ४. सवारी साधन विवरण (Vehicle Details)
          </div>
          <div className="grid grid-cols-4 divide-x divide-stone-900 text-[11px]">
            <div className="p-2">
              <span className="text-[10px] text-stone-500 block">Mode:</span>
              <span className="font-bold text-stone-900">{transportMode}</span>
            </div>
            <div className="p-2">
              <span className="text-[10px] text-stone-500 block">सवारी साधन नं. (Vehicle No):</span>
              {isReadOnly ? (
                <div className="font-bold text-stone-950 py-0.5 break-words">
                  {vehicleNumber || '—'}
                </div>
              ) : (
                <input
                  type="text"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value)}
                  placeholder="बा २ प ४५६७"
                  className="w-full font-bold text-stone-950 bg-transparent px-1 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                />
              )}
            </div>
            <div className="p-2">
              <span className="text-[10px] text-stone-500 block">चालक / प्रतिनिधि (Driver):</span>
              {isReadOnly ? (
                <div className="font-semibold text-stone-950 py-0.5 break-words">
                  {driverName || '—'}
                </div>
              ) : (
                <input
                  type="text"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="चालकको नाम"
                  className="w-full font-semibold text-stone-950 bg-transparent px-1 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                />
              )}
            </div>
            <div className="p-2">
              <span className="text-[10px] text-stone-500 block">सम्पर्क नं. (Phone):</span>
              {isReadOnly ? (
                <div className="font-mono text-stone-950 py-0.5 break-words">
                  {driverPhone || '—'}
                </div>
              ) : (
                <input
                  type="text"
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value)}
                  placeholder="९८..."
                  className="w-full font-mono text-stone-950 bg-transparent px-1 py-0.5 border-0 focus:outline-none focus:bg-amber-50 rounded-none"
                />
              )}
            </div>
          </div>
        </div>

        {/* ------------------------------------------------------------------- */}
        {/* SECTION 5: Signatures & Authorization                               */}
        {/* ------------------------------------------------------------------- */}
        <div className="p-4 grid grid-cols-2 gap-8 text-xs">
          {/* Receiver Signature */}
          <div className="border border-dashed border-stone-400 p-4 rounded-xs bg-stone-50/50 flex flex-col justify-between h-36">
            <span className="text-[11px] font-bold text-stone-700 uppercase tracking-wider block">
              बुझिलिनेको दस्तखत (Receiver's Signature)
            </span>
            <div className="space-y-1 pt-4 border-t border-stone-400">
              <div className="flex items-center gap-1 text-[11px]">
                <span className="text-stone-500">नाम:</span>
                {isReadOnly ? (
                  <span className="font-bold text-stone-900 py-0.5 flex-1 break-words">
                    {receiverSignatureName || '___________________'}
                  </span>
                ) : (
                  <input
                    type="text"
                    value={receiverSignatureName}
                    onChange={(e) => setReceiverSignatureName(e.target.value)}
                    placeholder="सामान बुझ्नेको नाम"
                    className="flex-1 font-bold text-stone-900 bg-transparent border-b border-stone-300 py-0.5"
                  />
                )}
              </div>
              <div className="text-[10px] text-stone-500">मिति / समय: ___________________</div>
            </div>
          </div>

          {/* Authorized Signatory */}
          <div className="border border-dashed border-stone-400 p-4 rounded-xs bg-stone-50/50 flex flex-col justify-between h-36">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-stone-700 uppercase tracking-wider">
                अधिकारिक हस्ताक्षर (Authorized Signatory)
              </span>
              <span className="text-[10px] text-stone-400 italic">संस्थाको छाप</span>
            </div>
            <div className="space-y-1 pt-4 border-t border-stone-400">
              <div className="flex items-center gap-1 text-[11px]">
                <span className="text-stone-500">हस्ताक्षरकर्ता:</span>
                {isReadOnly ? (
                  <span className="font-bold text-stone-900 py-0.5 flex-1 break-words">
                    {authorizedSignatureName}
                  </span>
                ) : (
                  <input
                    type="text"
                    value={authorizedSignatureName}
                    onChange={(e) => setAuthorizedSignatureName(e.target.value)}
                    className="flex-1 font-bold text-stone-900 bg-transparent border-b border-stone-300 py-0.5"
                  />
                )}
              </div>
              <div className="text-[10px] text-stone-500 font-semibold">{fromName || companyInfo?.company_name}</div>
            </div>
          </div>
        </div>

        {/* Footer Note */}
        <div className="bg-stone-100 border-t border-stone-900 px-4 py-2 text-[10px] text-stone-600 text-center">
          {companyInfo?.dispatch_terms || 'यो कागजात प्रिन्टफ्लो कम्प्युटर प्रणालीबाट उत्पन्न गरिएको आधिकारीक डिस्प्याच चलानी बिल हो।'}
        </div>
      </div>
    </div>,
    document.body
  );
};
