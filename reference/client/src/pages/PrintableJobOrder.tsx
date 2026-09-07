import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { buildNepaliPrintForm, buildPrintableJobOrder } from "../../../shared/jobOrderPrint";
import { pdfRenderCompatibilityCss, preparePdfCapture } from "../../../shared/pdfRenderCompatibility";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { ArrowLeft, Download, Loader2, Printer, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { Link, useRoute } from "wouter";
import { toast } from "sonner";

const cell = "border border-stone-800 px-2 py-2";
const productionHeaders = ["विवरण", "पेज देखि सम्म", "कागजको गुणस्तर", "फुल सिट साइज", "ग्राम", "कागज परिमाण", "छपाई साइज", "इम्प्रेसन", "प्लेट संख्या", "कलर", "मेसिन", "कैफियत"];

export default function PrintableJobOrder() {
  const [, params] = useRoute("/orders/:id/print");
  const orderId = Number(params?.id);
  const { data, isLoading, error } = trpc.orders.get.useQuery({ orderId }, { enabled: Number.isFinite(orderId) && orderId > 0 });
  const sheetRef = useRef<HTMLElement>(null);
  const [downloading, setDownloading] = useState(false);
  useEffect(() => { document.title = data?.order ? `${data.order.orderNumber} · Job Order` : "Job Order"; }, [data?.order]);
  if (isLoading) return <main className="min-h-screen bg-stone-100 p-6"><div className="mx-auto h-[70vh] max-w-[210mm] animate-pulse bg-white" /></main>;
  if (error || !data) return <main className="min-h-screen bg-stone-100 p-6"><div className="mx-auto max-w-xl bg-white p-8"><h1 className="font-heading">Job order unavailable.</h1><Link href="/" className="mt-4 inline-block text-sm underline">Return to workspace</Link></div></main>;
  const { order } = data;
  const printable = buildPrintableJobOrder(order, window.location.origin);
  const nepali = buildNepaliPrintForm(order);
  const formRows = [...nepali.productionRows, ...Array.from({ length: Math.max(0, 5 - nepali.productionRows.length) }, () => null)];
  const downloadPdf = async () => {
    if (!sheetRef.current) return;
    setDownloading(true);
    const captureStyles = document.createElement("style"); captureStyles.setAttribute("data-pdf-render-compatibility", "true"); captureStyles.textContent = pdfRenderCompatibilityCss; document.head.appendChild(captureStyles);
    const restoreCapture = preparePdfCapture(sheetRef.current);
    try {
      await document.fonts?.ready;
      const canvas = await html2canvas(sheetRef.current, { scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false });
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true }); const pageWidth = 210; const pageHeight = 297; const imageHeight = (canvas.height * pageWidth) / canvas.width; const image = canvas.toDataURL("image/jpeg", 0.96); let offset = 0;
      pdf.addImage(image, "JPEG", 0, offset, pageWidth, imageHeight, undefined, "FAST");
      for (let remaining = imageHeight - pageHeight; remaining > 0; remaining -= pageHeight) { offset = remaining - imageHeight; pdf.addPage(); pdf.addImage(image, "JPEG", 0, offset, pageWidth, imageHeight, undefined, "FAST"); }
      pdf.save(printable.filename); toast.success("A4 job-order PDF downloaded.");
    } catch (downloadError) { toast.error(downloadError instanceof Error ? downloadError.message : "Could not generate the PDF."); }
    finally { restoreCapture(); captureStyles.remove(); setDownloading(false); }
  };
  return <main className="min-h-screen bg-stone-200/70 px-3 py-5 sm:px-6 print:bg-white print:p-0">
    <div className="job-order-toolbar mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-3"><Link href={`/orders/${order.id}`} className="inline-flex items-center gap-2 text-[10px] font-semibold tracking-[.12em] text-stone-600 hover:text-stone-950"><ArrowLeft className="h-3.5 w-3.5" />ORDER DETAIL</Link><div className="flex flex-wrap gap-2"><Button onClick={() => void downloadPdf()} disabled={downloading} className="h-9 rounded-none bg-stone-950 px-3 text-[10px] tracking-[.12em] text-[#f7f2e8]">{downloading ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-2 h-3.5 w-3.5" />}{downloading ? "GENERATING PDF" : "DOWNLOAD A4 PDF"}</Button><Button onClick={() => window.print()} variant="outline" className="h-9 rounded-none border-stone-900 px-3 text-[10px] tracking-[.12em]"><Printer className="mr-2 h-3.5 w-3.5" />PRINT</Button></div></div>
    <article ref={sheetRef} lang="ne" className="job-order-sheet mx-auto min-h-[277mm] max-w-[210mm] bg-white p-[3mm] text-stone-950 shadow-sm print:min-h-0 print:shadow-none" style={{ fontFamily: "'Noto Sans Devanagari', sans-serif" }}>
      <div className="border border-stone-900 text-[10px] leading-snug">
        <section className="grid grid-cols-[1fr_46mm]"><div className={`${cell} min-h-12`}><Label>अर्डर दिने को नाम र सम्पर्क:</Label><p className="mt-1 font-medium">{nepali.clientAndContact}</p></div><div className={`${cell} row-span-2 relative`}><Label>अर्डर नं.:</Label><p className="mt-1 font-mono text-xl font-bold leading-none">{order.orderNumber}</p><div className="absolute bottom-2 right-2 flex items-center gap-1"><QRCodeSVG value={printable.trackingUrl} size={34} bgColor="#ffffff" fgColor="#191712" level="M" /><QrCode className="h-3 w-3 text-stone-600" /></div></div><div className={`${cell} min-h-12`}><Label>कामको विवरण:</Label><p className="mt-1 font-medium">{nepali.jobDescription}</p></div></section>
        <section className="grid grid-cols-[1.15fr_.55fr_1fr_1.05fr_46mm]"><NepaliField label="अर्डर संख्या:" value={nepali.quantity} /><NepaliField label="एकाइ:" value={order.measurementUnit || "—"} /><NepaliField label="तयारी साइज:" value={nepali.preparedSize} /><NepaliField label="प्रयोग गर्ने मेसिन:" value={nepali.machine} /><NepaliField label="बुझाउनुपर्ने मिति:" value={nepali.dueDate} /></section>
        <section className="grid grid-cols-[1fr_1fr]"><NepaliField label="अर्डर मिति:" value={nepali.orderDate} /><NepaliField label="प्रिन्ट मटेरियल:" value={nepali.material} /></section>
        <section className="grid grid-cols-3"><NepaliField label="अर्डर प्रकार:" value={nepali.orderType} /><NepaliField label="अर्डर प्रकृति:" value={nepali.orderNature} /><NepaliField label="वर्कफ्लो:" value={nepali.workflow} /></section>
        <section className={`${cell} min-h-[21mm]`}><Label>विशेष निर्देशन:</Label><p className="mt-1 whitespace-pre-wrap">{nepali.specialInstructions}</p></section>
        <section className="overflow-hidden"><table className="w-full table-fixed border-collapse text-[7px] leading-tight"><colgroup>{[9, 11, 11, 11, 6, 9, 8, 7, 7, 6, 7, 8].map((width, index) => <col key={index} style={{ width: `${width}%` }} />)}</colgroup><thead><tr>{productionHeaders.map(header => <th key={header} className="border border-stone-800 bg-[#efefe5] px-1 py-2 text-left font-semibold">{header}</th>)}</tr></thead><tbody>{formRows.map((row, index) => <tr key={index} className="h-[15mm] align-top">{row ? [row.description, row.pages, row.paper, row.fullSheet, row.gsm, row.paperQuantity, row.cutSize, row.impressions, row.plates, row.color, row.machine, row.remarks].map((value, cellIndex) => <td className="border border-stone-800 px-1 py-1" key={cellIndex}>{value}</td>) : productionHeaders.map((_, cellIndex) => <td className="border border-stone-800" key={cellIndex} />)}</tr>)}</tbody></table></section>
        <section className="px-2 py-3 text-[9px] leading-7"><p><b>फोल्डिङ फर्म संख्या:</b> ..............., &nbsp; <b>जम्मा फोल्डिङ इम्प्रेसन:</b> ..............., &nbsp; <b>नम्बरिङ सुरु:</b> ............... देखि ............... सम्म, &nbsp; <b>लेमिनेशन:</b> {nepali.finishing}</p><p><b>पर्फेक्ट/क्रिजिङ:</b> ........................................................, &nbsp; <b>बाइन्डिङ:</b> ........................................................, &nbsp; <b>तयारी परिमाण:</b> {nepali.quantity}</p><p><b>तयारी गर्नेको/बुझ्नेको नाम:</b> ........................................................ सही: ................................... मिति: ........................ चलानी/बिल नं.: ....................</p></section>
        <section className="grid grid-cols-4 border-t border-stone-900">{["अर्डर दिनेको सही:", "अपरेटरको सही:", "बाइन्डिङ गर्नेको सही:", "प्रमाणित गर्नेको सही:"].map(label => <div className="min-h-[26mm] border-r border-stone-900 p-2 last:border-r-0" key={label}><p className="font-medium">{label}</p><p className="mt-9">नाम:</p></div>)}</section>
      </div>
      <div className="mt-2 flex justify-between px-1 text-[7px] text-stone-500"><span>प्रिन्टफ्लो उत्पादन आदेश</span><span>अर्डर मिति: {nepali.orderDate} · ट्र्याकिङ: {printable.trackingCode}</span></div>
    </article>
  </main>;
}

function Label({ children }: { children: React.ReactNode }) { return <p className="font-semibold">{children}</p>; }
function NepaliField({ label, value }: { label: string; value: string }) { return <div className={`${cell} min-h-12`}><Label>{label}</Label><p className="mt-1 font-medium">{value}</p></div>; }
