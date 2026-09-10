import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { QRCodeSVG } from 'qrcode.react';
import {
  FileDown,
  Image as ImageIcon,
  Printer,
  X,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { api, JobOrder } from '../../services/api';
import { toNepaliDigits } from '../../locales/i18n';
import { ADToBS } from 'bikram-sambat-js';
import { Button } from '../../components/Button';

interface OrderVoucherModalProps {
  order: JobOrder;
  onClose: () => void;
}

const productionHeaders = [
  'विवरण',
  'कागजको गुणस्तर',
  'फूल सिट साइज',
  'ग्राम (GSM)',
  'कागज परिमाण',
  'छपाई साइज',
  'इम्प्रेसन',
  'कलर',
  'प्लेट संख्या',
  'मेसिन',
  'कैफियत',
];

export const OrderVoucherModal: React.FC<OrderVoucherModalProps> = ({ order, onClose }) => {
  const voucherRef = useRef<HTMLDivElement>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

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

  const details = order.extraProductionDetails || {};
  const isProductOrder = details.templateType === 'product-order';

  // Format clean base filename: {order_name:order_id}.pdf (sanitizing illegal OS characters for Windows/Mac)
  const sanitize = (text: string) =>
    (text || '')
      .replace(/[/\\?%*:|"<>]/g, '_')
      .replace(/\s+/g, '_')
      .trim();

  const safeOrderName = sanitize(order.jobTitle || 'order');
  const safeOrderId = sanitize(order.orderNumber || order.id || 'id');
  const baseFileName = `${safeOrderName}_${safeOrderId}`;
  const pdfFileName = `${baseFileName}.pdf`;
  const imageFileName = `${baseFileName}.png`;

  // Format customer contact display
  const customerInfo = (() => {
    const cust = order.customer || details.customerForm;
    if (cust) {
      const parts = [
        cust.companyName || cust.contactPerson || order.customerName,
        cust.contactPerson && cust.companyName ? `सम्पर्क: ${cust.contactPerson}` : '',
        cust.mobile ? `फोन: ${cust.mobile}` : order.phone ? `फोन: ${order.phone}` : '',
        cust.pan ? `PAN: ${cust.pan}` : '',
        cust.address ? `ठेगाना: ${cust.address}` : '',
      ].filter(Boolean);
      return parts.join(' | ');
    }
    const parts = [order.customerName];
    if (order.phone) parts.push(`फोन: ${order.phone}`);
    return parts.join(' | ');
  })();

  // Public access tracking URL
  const trackingUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/public/order-status/${encodeURIComponent(order.orderNumber)}`
      : '';

  // Capture voucher element to PNG data URL
  const captureImage = async () => {
    if (!voucherRef.current) return null;
    return await toPng(voucherRef.current, {
      quality: 0.98,
      pixelRatio: 2, // 2x for crisp typography
      backgroundColor: '#ffffff',
      cacheBust: true,
    });
  };

  // Download PDF with normal balanced margins (no massive empty space)
  const handleDownloadPdf = async () => {
    if (!voucherRef.current || isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    setDownloadSuccess(null);
    try {
      const dataUrl = await captureImage();
      if (!dataUrl) throw new Error('Could not capture document image');

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      const pdfWidth = pdf.internal.pageSize.getWidth(); // 210mm
      const pdfHeight = pdf.internal.pageSize.getHeight(); // 297mm
      const margin = 10; // 10mm normal clean margin
      const contentWidth = pdfWidth - margin * 2; // 190mm

      const img = new Image();
      img.src = dataUrl;
      await new Promise((resolve) => {
        img.onload = resolve;
      });

      const calculatedHeight = (img.height * contentWidth) / img.width;

      if (calculatedHeight <= pdfHeight - margin * 2) {
        // Fits comfortably on single page with normal margin
        pdf.addImage(dataUrl, 'PNG', margin, margin, contentWidth, calculatedHeight, undefined, 'FAST');
      } else {
        const scale = Math.min(contentWidth / img.width, (pdfHeight - margin * 2) / img.height);
        const renderW = img.width * scale;
        const renderH = img.height * scale;
        const xOffset = (pdfWidth - renderW) / 2;
        pdf.addImage(dataUrl, 'PNG', xOffset, margin, renderW, renderH, undefined, 'FAST');
      }

      pdf.save(pdfFileName);
      await api.recordPdfDownloaded(order.id);
      setDownloadSuccess(`PDF सुरक्षित भयो: ${pdfFileName}`);
      setTimeout(() => setDownloadSuccess(null), 4000);
    } catch (err) {
      console.error('PDF Generation Error:', err);
      alert('PDF तयार गर्दा त्रुटि भयो। कृपया प्रिन्ट विकल्प प्रयोग गर्नुहोस्।');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Download Image (PNG)
  const handleDownloadImage = async () => {
    if (!voucherRef.current || isGeneratingImage) return;
    setIsGeneratingImage(true);
    setDownloadSuccess(null);
    try {
      const dataUrl = await captureImage();
      if (!dataUrl) throw new Error('Could not capture document image');

      const link = document.createElement('a');
      link.download = imageFileName;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setDownloadSuccess(`तस्बिर सुरक्षित भयो: ${imageFileName}`);
      setTimeout(() => setDownloadSuccess(null), 4000);
    } catch (err) {
      console.error('Image Generation Error:', err);
      alert('तस्बिर डाउनलोड गर्दा त्रुटि भयो। कृपया पुनः प्रयास गर्नुहोस्।');
    } finally {
      setIsGeneratingImage(false);
    }
  };

  // Normalized spec rows for Print Order - ONLY REQUIRED LIST ROWS (no empty padding rows)
  const specRows: any[] = (() => {
    const rawRows = order.productionItems || details.specRows || [];
    if (rawRows.length > 0) {
      const validRows = rawRows.filter((r: any) =>
        Boolean(
          (r.description && r.description.trim() && r.description !== '—') ||
          (r.title && r.title.trim()) ||
          (r.paperQuality && r.paperQuality.trim()) ||
          (r.paper && r.paper.trim()) ||
          (r.paperQuantity && r.paperQuantity.trim()) ||
          (r.quantity && Number(r.quantity) > 0)
        )
      );
      if (validRows.length > 0) return validRows;
    }
    return [
      {
        description: order.jobTitle,
        paperQuality: order.paperType,
        fullSheetSize: '—',
        gsm: details.gsm || '—',
        paperQuantity: `${toNepaliDigits(order.quantity)} ${details.measurementUnit || 'थान'}`,
        cutSize: details.preparedSize || '—',
        impressions: '—',
        color: '—',
        plateCount: '—',
        machineName: details.selectedMachine || details.machine || details.machineName || '—',
        remarks: '—',
      },
    ];
  })();

  // Product order rows - ONLY REQUIRED LIST ROWS (no empty padding rows)
  const productRows: any[] = (() => {
    const raw = details.rows || order.productionItems || [];
    const valid = raw.filter((r: any) =>
      Boolean(
        (r.description && r.description.trim() && r.description !== '—') ||
        (r.title && r.title.trim()) ||
        (r.quantity && Number(r.quantity) > 0)
      )
    );
    if (valid.length > 0) return valid;
    return [{ sn: 1, description: order.jobTitle, quantity: order.quantity, unit: 'थान', remarks: '—' }];
  })();

  return createPortal(
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-transparent flex flex-col items-center justify-start p-2 sm:p-5 print:p-0 print:bg-white print:static"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Dynamic print stylesheet so only the voucher element prints cleanly */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #order-voucher-sheet, #order-voucher-sheet * {
            visibility: visible !important;
          }
          #order-voucher-sheet {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            border: 1px solid #1c1917 !important;
            box-shadow: none !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          @page {
            size: A4 portrait;
            margin: 8mm;
          }
        }
      `}</style>

      {/* Top Action Toolbar (Hidden during print) */}
      <div className="w-full max-w-[210mm] bg-stone-950 text-white border border-stone-800 p-3 sm:p-4 mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xl print:hidden rounded-none">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm sm:text-base font-bold text-teal-300">
              अर्डर फारम पूर्वावलोकन (A4 ढाँचा)
            </h2>
            <span className="text-[10px] bg-stone-800 text-stone-300 px-2 py-0.5 border border-stone-700 font-mono">
              A4 भौचर
            </span>
          </div>
          <p className="text-xs text-stone-400 mt-0.5 font-mono">
            फाइल नाम: <span className="text-stone-200 font-bold">{pdfFileName}</span>
          </p>
          {downloadSuccess && (
            <p className="text-xs text-emerald-400 font-medium mt-1 flex items-center gap-1">
              <CheckCircle2 size={13} /> {downloadSuccess}
            </p>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* PDF Download Button */}
          <Button
            variant="primary"
            size="sm"
            onClick={handleDownloadPdf}
            disabled={isGeneratingPdf || isGeneratingImage}
            icon={isGeneratingPdf ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
          >
            {isGeneratingPdf ? 'PDF बन्दैछ...' : 'PDF डाउनलोड'}
          </Button>

          {/* Image Download Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadImage}
            disabled={isGeneratingPdf || isGeneratingImage}
            className="bg-stone-900 text-stone-100 hover:bg-stone-800 border-stone-700"
            icon={isGeneratingImage ? <Loader2 size={14} className="animate-spin" /> : <ImageIcon size={14} />}
          >
            {isGeneratingImage ? 'तस्बिर बन्दैछ...' : 'तस्बिर (Image) डाउनलोड'}
          </Button>

          {/* Direct Print Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="bg-stone-900 text-stone-100 hover:bg-stone-800 border-stone-700"
            icon={<Printer size={14} />}
          >
            प्रिन्ट
          </Button>

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer ml-1"
            title="बन्द गर्नुहोस्"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* PHYSICAL A4 ORDER SHEET VOUCHER CONTAINER                             */}
      {/* Natural height, normal margin, no artificial empty spaces beneath     */}
      {/* --------------------------------------------------------------------- */}
      <div
        id="order-voucher-sheet"
        ref={voucherRef}
        className="w-full max-w-[210mm] min-w-[700px] bg-white border-2 border-stone-900 shadow-2xl text-stone-950 font-sans text-xs leading-tight select-text print:shadow-none print:border-stone-900 print:w-full print:max-w-none mb-10"
      >
        {!isProductOrder ? (
          /* ================================================================= */
          /* PRINT ORDER VOUCHER (छपाई उत्पादन आदेश)                          */
          /* ================================================================= */
          <div className="w-full">
            {/* TOP HEADER: Title, Client info, Order No, Public QR & Dates */}
            <div className="grid grid-cols-[1fr_82mm] border-b-2 border-stone-900">
              <div className="p-3 border-r-2 border-stone-900 flex flex-col justify-between space-y-2">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-black tracking-wider text-stone-900 uppercase">
                      प्रिन्टफ्लो · छपाई उत्पादन आदेश (Job Order Sheet)
                    </span>
                    <span className="text-[9px] bg-stone-100 px-2 py-0.5 border border-stone-500 font-bold uppercase">
                      भौतिक अर्डर भौचर
                    </span>
                  </div>

                  <div className="space-y-1">
                    <span className="block text-[10px] font-bold text-stone-700">
                      अर्डर दिनेको नाम र सम्पर्क (Client & Contact):
                    </span>
                    <div className="p-2 bg-stone-50 border border-stone-400 font-bold text-stone-950 min-h-[34px] flex items-center text-[11px]">
                      {customerInfo || '—'}
                    </div>
                  </div>
                </div>

                <div className="space-y-1 pt-1">
                  <span className="block text-[10px] font-bold text-stone-700">
                    कामको विवरण / प्रोजेक्ट शीर्षक (Job Title):
                  </span>
                  <div className="p-2 bg-stone-50/70 border border-stone-400 font-black text-xs text-stone-950 min-h-[46px] flex items-center leading-relaxed">
                    {order.jobTitle}
                  </div>
                </div>
              </div>

              {/* Top Right: Order No, Public Access QR & Dates */}
              <div className="p-3 bg-stone-50/60 flex flex-col justify-between space-y-2">
                <div className="bg-white border-2 border-stone-900 p-2.5 flex items-center justify-between gap-2 shadow-2xs">
                  <div className="flex-1 min-w-0">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-stone-600 mb-0.5">
                      अर्डर नं. (Order No):
                    </div>
                    <a
                      href={trackingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-lg font-black font-mono tracking-wider text-stone-950 hover:text-teal-700 block truncate"
                      title="सार्वजनिक अर्डर स्थिति हेर्नुहोस्"
                    >
                      {order.orderNumber}
                    </a>
                    <div className="mt-1 flex items-center gap-1 text-[8px] text-stone-600 font-bold">
                      <span className="bg-stone-100 px-1 py-0.2 border border-stone-400">
                        सार्वजनिक पहुँच / ट्र्याक
                      </span>
                    </div>
                  </div>

                  <a
                    href={trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1 bg-white border border-stone-400 shrink-0 hover:border-stone-900 transition-colors"
                    title="QR स्क्यान गरी सार्वजनिक स्थिति हेर्नुहोस्"
                  >
                    <QRCodeSVG
                      value={trackingUrl}
                      size={56}
                      level="M"
                      includeMargin={false}
                    />
                  </a>
                </div>

                <div className="space-y-1">
                  <span className="block text-[9px] font-bold text-stone-700">अर्डर मिति:</span>
                  <div className="bg-white border border-stone-400 px-2 py-1 text-[11px] font-medium">
                    {toNepaliDigits(
                      details.orderDate ||
                        (order.createdAt
                          ? ADToBS(new Date(order.createdAt).toISOString().split('T')[0])
                          : '—')
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="block text-[9px] font-bold text-stone-700">बुझाउनुपर्ने मिति (Due Date):</span>
                  <div className="bg-white border border-stone-400 px-2 py-1 text-[11px] font-bold text-rose-800">
                    {toNepaliDigits(order.deliveryDate || details.dueDate || '—')}
                  </div>
                </div>
              </div>
            </div>

            {/* PRIMARY SPECS ROW (3 Columns: अर्डर संख्या, एकाइ, तयारी साइज) */}
            <div className="p-3 border-b-2 border-stone-900 space-y-2.5 text-xs bg-white">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <span className="block text-[9px] font-bold text-stone-700 mb-1">अर्डर संख्या:</span>
                  <div className="border border-stone-400 px-2 py-1 font-black text-stone-900 bg-stone-50 text-center">
                    {toNepaliDigits(order.quantity)}
                  </div>
                </div>

                <div>
                  <span className="block text-[9px] font-bold text-stone-700 mb-1">एकाइ:</span>
                  <div className="border border-stone-400 px-2 py-1 font-bold text-stone-900 bg-stone-50 text-center">
                    {details.measurementUnit || 'थान'}
                  </div>
                </div>

                <div>
                  <span className="block text-[9px] font-bold text-stone-700 mb-1">तयारी साइज:</span>
                  <div className="border border-stone-400 px-2 py-1 font-bold text-stone-900 bg-stone-50 text-center">
                    {details.preparedSize || 'A4'}
                  </div>
                </div>
              </div>

              {/* Order Type & Material */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div>
                  <span className="block text-[9px] font-bold text-stone-700 mb-1">अर्डर प्रकार:</span>
                  <div className="border border-stone-400 px-2 py-1 font-semibold text-stone-900 bg-white">
                    {details.orderType || 'सामान्य छपाई'}
                  </div>
                </div>

                <div>
                  <span className="block text-[9px] font-bold text-stone-700 mb-1">प्रिन्ट मटेरियल / कागज:</span>
                  <div className="border border-stone-400 px-2 py-1 font-semibold text-stone-900 bg-white">
                    {details.printMaterial || order.paperType || '—'}
                  </div>
                </div>
              </div>

              {/* Special Instructions */}
              <div className="pt-1">
                <span className="block text-[9px] font-bold text-stone-800 mb-1">
                  विशेष निर्देशन (Special Instructions):
                </span>
                <div className="border border-stone-400 bg-stone-50/50 p-2 text-xs font-medium text-stone-900 min-h-[38px] leading-relaxed">
                  {details.specialInstructions || order.notes || '—'}
                </div>
              </div>
            </div>

            {/* SPECIFICATIONS TABLE (11 COLUMNS - ONLY REQUIRED LIST ROWS) */}
            <div className="border-b-2 border-stone-900 overflow-hidden">
              <table className="w-full table-fixed border-collapse text-[10px] leading-tight font-sans">
                <colgroup>
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '12%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '7%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '7%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '10%' }} />
                </colgroup>
                <thead>
                  <tr className="bg-[#efefe5] text-stone-950 border-b-2 border-stone-900">
                    {productionHeaders.map((h, i) => (
                      <th
                        key={i}
                        className="border-r border-stone-800 last:border-r-0 px-1.5 py-2 text-left font-black text-[10px]"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {specRows.map((row, idx) => (
                    <tr key={idx} className="border-b border-stone-800 last:border-b-0 min-h-[26px]">
                      <td className="border-r border-stone-800 px-1.5 py-1.5 font-bold text-stone-900 truncate">
                        {row.description || '—'}
                      </td>
                      <td className="border-r border-stone-800 px-1.5 py-1.5 text-stone-900 truncate">
                        {row.paperQuality || row.paper || '—'}
                      </td>
                      <td className="border-r border-stone-800 px-1.5 py-1.5 text-stone-900 truncate">
                        {row.fullSheetSize || '—'}
                      </td>
                      <td className="border-r border-stone-800 px-1 py-1.5 text-stone-900 text-center font-mono font-bold">
                        {row.gsm || '—'}
                      </td>
                      <td className="border-r border-stone-800 px-1.5 py-1.5 text-stone-900 truncate">
                        {row.paperQuantity || `${toNepaliDigits(row.quantity || order.quantity)} ${details.measurementUnit || 'थान'}`}
                      </td>
                      <td className="border-r border-stone-800 px-1.5 py-1.5 text-stone-900 truncate">
                        {row.cutSize || details.preparedSize || '—'}
                      </td>
                      <td className="border-r border-stone-800 px-1.5 py-1.5 text-stone-900 text-center">
                        {row.impressions || '—'}
                      </td>
                      <td className="border-r border-stone-800 px-1.5 py-1.5 text-stone-900 truncate">
                        {row.color || '—'}
                      </td>
                      <td className="border-r border-stone-800 px-1 py-1.5 text-stone-900 text-center font-bold">
                        {row.plateCount || '—'}
                      </td>
                      <td className="border-r border-stone-800 px-1.5 py-1.5 text-stone-900 truncate">
                        {row.machineName || details.selectedMachine || details.machine || details.machineName || '—'}
                      </td>
                      <td className="px-1.5 py-1.5 text-stone-900 truncate">
                        {row.remarks || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* POST-PRESS & FINISHING DETAILS */}
            <div className="p-3 border-b-2 border-stone-900 text-[11px] leading-relaxed space-y-2 bg-[#faf9f5]">
              <div className="font-black text-stone-900 text-xs border-b border-stone-400 pb-1">
                पोष्ट-प्रेस तथा फिनिसिङ विवरण (Post-Print / Finishing):
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                <div className="border border-stone-300 bg-white p-1.5">
                  <span className="block text-[9px] font-bold text-stone-700">फोल्डिङ फर्म संख्या:</span>
                  <span className="font-bold text-stone-950 text-xs">
                    {details.finishing?.foldingForms || '—'}
                  </span>
                </div>

                <div className="border border-stone-300 bg-white p-1.5">
                  <span className="block text-[9px] font-bold text-stone-700">जम्मा फोल्डिङ इम्प्रेसन:</span>
                  <span className="font-bold text-stone-950 text-xs">
                    {details.finishing?.totalFolderImpression || '—'}
                  </span>
                </div>

                <div className="border border-stone-300 bg-white p-1.5">
                  <span className="block text-[9px] font-bold text-stone-700">कभर लेमिनेसन:</span>
                  <span className="font-bold text-stone-950 text-xs">
                    {details.finishing?.coverLamination || details.finishing?.lamination || '—'}
                  </span>
                </div>

                <div className="border border-stone-300 bg-white p-1.5">
                  <span className="block text-[9px] font-bold text-stone-700">बाइन्डिङ:</span>
                  <span className="font-bold text-stone-950 text-xs">
                    {details.finishing?.binding || '—'}
                  </span>
                </div>

                <div className="border border-stone-300 bg-white p-1.5">
                  <span className="block text-[9px] font-bold text-stone-700">नम्बरिङ:</span>
                  <span className="font-bold text-stone-950 text-xs">
                    {details.finishing?.requiresNumbering
                      ? `${toNepaliDigits(details.finishing.numberingFrom || '१')} देखि ${toNepaliDigits(details.finishing.numberingTo || '१०००')}`
                      : 'आवश्यक छैन'}
                  </span>
                </div>
              </div>
            </div>

            {/* 4-COLUMN SIGNATURE BOXES (Tightly and naturally placed) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 bg-white text-xs">
              <div className="p-3 border-r-2 border-b sm:border-b-0 border-stone-900 min-h-[85px] flex flex-col justify-between">
                <span className="font-bold text-[10px] text-stone-800">अर्डर दिनेको सही:</span>
                <div className="mt-6 border-t border-dashed border-stone-400 pt-1 text-[10px] text-stone-600">
                  {details.signatures?.customerSign || 'नाम / पद: ...........................'}
                </div>
              </div>

              <div className="p-3 border-r-2 border-b sm:border-b-0 border-stone-900 min-h-[85px] flex flex-col justify-between">
                <span className="font-bold text-[10px] text-stone-800">अपरेटरको सही:</span>
                <div className="mt-6 border-t border-dashed border-stone-400 pt-1 text-[10px] text-stone-600">
                  {details.signatures?.operatorSign || 'नाम / मेसिन अपरेटर'}
                </div>
              </div>

              <div className="p-3 border-r-2 border-stone-900 min-h-[85px] flex flex-col justify-between">
                <span className="font-bold text-[10px] text-stone-800">बाइन्डिङ गर्नेको सही:</span>
                <div className="mt-6 border-t border-dashed border-stone-400 pt-1 text-[10px] text-stone-600">
                  {details.signatures?.bindingSign || 'नाम / बाइन्डर'}
                </div>
              </div>

              <div className="p-3 min-h-[85px] flex flex-col justify-between">
                <span className="font-bold text-[10px] text-stone-800">प्रमाणित गर्नेको सही:</span>
                <div className="mt-6 border-t border-dashed border-stone-400 pt-1 text-[10px] text-stone-600">
                  {details.signatures?.approverSign || 'नाम / सुपरभाइजर'}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ================================================================= */
          /* PRODUCT ORDER VOUCHER (सामान / उत्पादन अर्डर फारम)               */
          /* ================================================================= */
          <div className="w-full">
            <div className="grid grid-cols-[1fr_82mm] border-b-2 border-stone-900">
              <div className="p-3 border-r-2 border-stone-900 flex flex-col justify-between space-y-2">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-black tracking-wider text-stone-900 uppercase">
                      प्रिन्टफ्लो · सामान / उत्पादन अर्डर फारम (Product Order Sheet)
                    </span>
                    <span className="text-[9px] bg-stone-100 px-2 py-0.5 border border-stone-500 font-bold uppercase">
                      भौतिक भौचर
                    </span>
                  </div>

                  <div className="space-y-1">
                    <span className="block text-[10px] font-bold text-stone-700">
                      ग्राहकको नाम र विवरण (Customer Name):
                    </span>
                    <div className="p-2 bg-stone-50 border border-stone-400 font-bold text-stone-950 min-h-[34px] flex items-center text-[11px]">
                      {customerInfo || '—'}
                    </div>
                  </div>
                </div>

                <div className="space-y-1 pt-1">
                  <span className="block text-[10px] font-bold text-stone-700">
                    प्रयोजन / अर्डर शीर्षक (Purpose / Title):
                  </span>
                  <div className="p-2 bg-stone-50/70 border border-stone-400 font-black text-xs text-stone-950 min-h-[46px] flex items-center leading-relaxed">
                    {order.jobTitle}
                  </div>
                </div>
              </div>

              <div className="p-3 bg-stone-50/60 flex flex-col justify-between space-y-2">
                <div className="bg-white border-2 border-stone-900 p-2.5 flex items-center justify-between gap-2 shadow-2xs">
                  <div className="flex-1 min-w-0">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-stone-600 mb-0.5">
                      अर्डर नं. (Order No):
                    </div>
                    <a
                      href={trackingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-lg font-black font-mono tracking-wider text-stone-950 hover:text-teal-700 block truncate"
                      title="सार्वजनिक अर्डर स्थिति हेर्नुहोस्"
                    >
                      {order.orderNumber}
                    </a>
                    <div className="mt-1 flex items-center gap-1 text-[8px] text-stone-600 font-bold">
                      <span className="bg-stone-100 px-1 py-0.2 border border-stone-400">
                        सार्वजनिक पहुँच / ट्र्याक
                      </span>
                    </div>
                  </div>

                  <a
                    href={trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1 bg-white border border-stone-400 shrink-0 hover:border-stone-900 transition-colors"
                    title="QR स्क्यान गरी सार्वजनिक स्थिति हेर्नुहोस्"
                  >
                    <QRCodeSVG
                      value={trackingUrl}
                      size={56}
                      level="M"
                      includeMargin={false}
                    />
                  </a>
                </div>

                <div className="space-y-1">
                  <span className="block text-[9px] font-bold text-stone-700">अर्डर मिति:</span>
                  <div className="bg-white border border-stone-400 px-2 py-1 text-[11px] font-medium">
                    {details.orderDate || (order.createdAt ? new Date(order.createdAt).toISOString().split('T')[0] : '—')}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="block text-[9px] font-bold text-stone-700">बुझाउनुपर्ने मिति:</span>
                  <div className="bg-white border border-stone-400 px-2 py-1 text-[11px] font-bold text-rose-800">
                    {order.deliveryDate || details.dueDate || '—'}
                  </div>
                </div>
              </div>
            </div>

            {/* Product Rows Table - ONLY REQUIRED ROWS */}
            <div className="border-b-2 border-stone-900 overflow-hidden">
              <table className="w-full table-fixed border-collapse text-[10px] leading-tight font-sans">
                <colgroup>
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '42%' }} />
                  <col style={{ width: '15%' }} />
                  <col style={{ width: '15%' }} />
                  <col style={{ width: '20%' }} />
                </colgroup>
                <thead>
                  <tr className="bg-[#efefe5] text-stone-950 border-b-2 border-stone-900">
                    <th className="border-r border-stone-800 px-2 py-2 text-center font-black">क्र.सं.</th>
                    <th className="border-r border-stone-800 px-2 py-2 text-left font-black">सामानको नाम / विवरण</th>
                    <th className="border-r border-stone-800 px-2 py-2 text-center font-black">परिमाण</th>
                    <th className="border-r border-stone-800 px-2 py-2 text-center font-black">एकाइ</th>
                    <th className="px-2 py-2 text-left font-black">कैफियत</th>
                  </tr>
                </thead>
                <tbody>
                  {productRows.map((row: any, idx: number) => (
                    <tr key={idx} className="border-b border-stone-800 last:border-b-0 min-h-[26px]">
                      <td className="border-r border-stone-800 p-2 text-center font-bold">
                        {toNepaliDigits(row.sn || idx + 1)}
                      </td>
                      <td className="border-r border-stone-800 p-2 font-bold text-stone-900">
                        {row.description || '—'}
                      </td>
                      <td className="border-r border-stone-800 p-2 text-center font-mono font-bold">
                        {toNepaliDigits(row.quantity || order.quantity)}
                      </td>
                      <td className="border-r border-stone-800 p-2 text-center">
                        {row.unit || 'थान'}
                      </td>
                      <td className="p-2 text-stone-800">
                        {row.remarks || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Special Instructions */}
            <div className="p-3 border-b-2 border-stone-900 text-xs">
              <span className="block text-[9px] font-bold text-stone-800 mb-1">
                विशेष निर्देशन / कैफियत (Special Instructions):
              </span>
              <div className="border border-stone-400 bg-stone-50/50 p-2 text-xs font-medium text-stone-900 min-h-[42px] leading-relaxed">
                {details.specialInstructions || order.notes || '—'}
              </div>
            </div>

            {/* 2-Column Product Signatures (Matching ProductOrderTemplate) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 bg-white text-xs">
              <div className="p-3 border-b sm:border-b-0 sm:border-r-2 border-stone-900 min-h-[85px] flex flex-col justify-between space-y-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-stone-800">अर्डर लिनेको नाम:</span>
                  <span className="text-xs font-bold text-stone-950">
                    {details.signatures?.receiverName || details.signatures?.requesterSign || '—'}
                  </span>
                </div>
                <div className="border-t border-dashed border-stone-400 pt-1 text-[10px] text-stone-600 flex items-center justify-between">
                  <span>अर्डर लिनेको सहि:</span>
                  <span className="font-mono text-stone-800">{details.signatures?.receiverSign || '...........................'}</span>
                </div>
              </div>

              <div className="p-3 min-h-[85px] flex flex-col justify-between space-y-2 bg-stone-50/20">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold text-stone-800">प्रमाणित गर्नेको नाम:</span>
                  <span className="text-xs font-bold text-stone-950">
                    {details.signatures?.approverName || '—'}
                  </span>
                </div>
                <div className="border-t border-dashed border-stone-400 pt-1 text-[10px] text-stone-600 flex items-center justify-between">
                  <span>प्रमाणित गर्नेको सहि:</span>
                  <span className="font-mono text-stone-800">{details.signatures?.approverSign || '...........................'}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
