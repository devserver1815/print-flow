import React from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, ExternalLink } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { PrintOrderFormData, PrintOrderSpecRow } from './types';
import { normalizeGsmToEnglishNumber, inputDate } from './defaults';
import { toNepaliDigits } from '../../../locales/i18n';
import { NepaliDatePickerInput } from '../../../components/NepaliDatePickerInput';
import { FuzzySuggestionInput } from '../../../components/FuzzySuggestionInput';
import { Customer, Employee, WorkflowTemplate, Department } from '../../../services/api';
import { WorkflowStageSelector } from '../WorkflowStageSelector';

interface PrintOrderTemplateProps {
  formData: PrintOrderFormData;
  setFormData: React.Dispatch<React.SetStateAction<PrintOrderFormData>>;
  machines: Array<{ id: string | number; title?: string; nameNepali?: string; name?: string }>;
  units: Array<{ id: string | number; title?: string; nameNepali?: string; abbreviation?: string; name?: string }>;
  orderTypes?: Array<{ id: string | number; nameNepali?: string; title?: string; code?: string }>;
  clientAndContactDisplay?: string;
  orderNumberPreview?: string;
  customers?: Customer[];
  employees?: Employee[];
  pageSizes?: Array<{ id: string | number; title: string; slug?: string; uniqueIdentifier?: string; detail?: any }>;
  workflowTemplates?: WorkflowTemplate[];
  departments?: Department[];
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

const DEFAULT_PAGE_SIZES = [
  'A4 (210 x 297 mm)',
  'A3 (297 x 420 mm)',
  'A5 (148 x 210 mm)',
  'B4 (250 x 353 mm)',
  'B5 (176 x 250 mm)',
  '1/8 डेमी (1/8 Demmi)',
  '1/4 डेमी (1/4 Demmi)',
  '1/2 डेमी (1/2 Demmi)',
  'फूल डेमी (Full Demmi)',
  '12 x 18 in',
  '13 x 19 in',
  'लिगल (Legal)',
  'लेटर (Letter)',
];

export const PrintOrderTemplate: React.FC<PrintOrderTemplateProps> = ({
  formData,
  setFormData,
  machines,
  units,
  orderTypes = [],
  clientAndContactDisplay = '',
  orderNumberPreview = 'JO-NEW',
  customers,
  employees,
  pageSizes = [],
  workflowTemplates = [],
  departments = [],
}) => {
  const updateField = <K extends keyof PrintOrderFormData>(key: K, value: PrintOrderFormData[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const updateFinishing = (key: keyof PrintOrderFormData['finishing'], value: string) => {
    setFormData((prev) => ({
      ...prev,
      finishing: { ...prev.finishing, [key]: value },
    }));
  };

  const updateSignature = (key: keyof PrintOrderFormData['signatures'], value: string) => {
    setFormData((prev) => ({
      ...prev,
      signatures: { ...prev.signatures, [key]: value },
    }));
  };

  const handleRowChange = (index: number, field: keyof PrintOrderSpecRow, value: string) => {
    setFormData((prev) => ({
      ...prev,
      specRows: prev.specRows.map((r, i) => (i === index ? { ...r, [field]: value } : r)),
    }));
  };

  const handleAddRow = () => {
    const nextIdx = formData.specRows.length + 1;
    const newRow: PrintOrderSpecRow = {
      description: '',
      paperQuality: '',
      fullSheetSize: '',
      gsm: '',
      paperQuantity: '',
      cutSize: '',
      impressions: '',
      plateCount: '',
      color: '',
      machineName: '',
      remarks: '',
    };
    setFormData((prev) => ({ ...prev, specRows: [...prev.specRows, newRow] }));
  };

  const handleRemoveRow = (index: number) => {
    if (formData.specRows.length <= 1) return;
    setFormData((prev) => ({
      ...prev,
      specRows: prev.specRows.filter((_, i) => i !== index),
    }));
  };

  return (
    <div className="order-sheet w-full bg-white shadow-sm border border-t-0 border-stone-900 rounded-none text-stone-950 font-sans text-xs leading-tight select-text">
      {/* --------------------------------------------------------------------- */}
      {/* TOP HEADER: Order Number, Client info, Title, Dates                   */}
      {/* --------------------------------------------------------------------- */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_82mm] border-b border-stone-900">
        <div className="p-3 border-b md:border-b-0 md:border-r border-stone-900 flex flex-col justify-between space-y-2">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold tracking-widest text-stone-600 uppercase">
                प्रिन्टफ्लो · छपाई उत्पादन आदेश (Job Order Sheet)
              </span>
              <span className="text-[9px] bg-stone-100 px-2 py-0.5 border border-stone-400 font-semibold">
                भौतिक अर्डर भौचर ढाँचा
              </span>
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-stone-800">
                अर्डर दिनेको नाम र सम्पर्क:
              </label>
              <div className="p-1.5 bg-stone-50 border border-stone-300 font-semibold text-stone-900 min-h-[30px] flex items-center">
                {clientAndContactDisplay || <span className="text-stone-400 font-normal">माथि ग्राहक चयन गर्नुहोस्...</span>}
              </div>
            </div>
          </div>

          <div className="space-y-1 min-h-0 pt-0.5">
            <label className="block text-[10px] font-bold text-stone-800">
              कामको विवरण / प्रोजेक्ट शीर्षक *:
            </label>
            <input
              type="text"
              required
              value={formData.jobTitle}
              onChange={(e) => updateField('jobTitle', e.target.value)}
              placeholder="उदा. वार्षिक प्रतिवेदन २०८१/८२ छपाई तथा बाइन्डिङ"
              className="w-full bg-transparent border border-stone-400 focus:border-stone-900 focus:ring-1 focus:ring-stone-900 px-2 py-1 font-bold text-xs text-stone-900 rounded-none leading-relaxed h-[32px]"
            />
          </div>

          {/* Workflow Stage Template Selection */}
          <WorkflowStageSelector
            workflowTemplateId={formData.workflowTemplateId}
            onWorkflowTemplateChange={(tplId) => updateField('workflowTemplateId', tplId)}
            workflowTemplates={workflowTemplates}
            departments={departments}
          />
        </div>

        {/* Top Right: Order No, QR & Dates */}
        <div className="p-3 bg-stone-50/70 flex flex-col justify-between space-y-2.5">
          <div className="bg-white border border-stone-900 p-2.5 flex items-center justify-between gap-2.5 shadow-xs">
            <div className="flex-1 min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-wider text-stone-600 mb-0.5">
                अर्डर नं. (Order No):
              </div>
              <Link
                to={`/public/order-status/${encodeURIComponent(orderNumberPreview)}`}
                target="_blank"
                className="text-base sm:text-lg font-black font-mono tracking-wider text-stone-950 hover:text-teal-700 block truncate"
                title="सार्वजनिक अर्डर स्थिति हेर्न क्लिक गर्नुहोस्"
              >
                {orderNumberPreview}
              </Link>
              <div className="mt-1 flex items-center gap-1 text-[8px] text-stone-500 font-semibold">
                <span className="bg-stone-100 text-stone-700 px-1 py-0.2 border border-stone-300">
                  सार्वजनिक पहुँच / ट्र्याक
                </span>
                <ExternalLink className="w-2.5 h-2.5 text-stone-400" />
              </div>
            </div>

            <Link
              to={`/public/order-status/${encodeURIComponent(orderNumberPreview)}`}
              target="_blank"
              className="p-1 bg-white border border-stone-300 hover:border-stone-900 transition-colors shrink-0 shadow-xs"
              title="QR स्क्यान गरी सार्वजनिक अर्डर स्थिति हेर्नुहोस्"
            >
              <QRCodeSVG
                value={`${typeof window !== 'undefined' ? window.location.origin : ''}/public/order-status/${encodeURIComponent(orderNumberPreview)}`}
                size={58}
                level="M"
                includeMargin={false}
              />
            </Link>
          </div>

          <div className="space-y-1">
            <label className="block text-[9px] font-bold text-stone-700">अर्डर मिति:</label>
            <NepaliDatePickerInput
              value={formData.orderDate}
              onChange={(val) => updateField('orderDate', val)}
              inputClassName="w-full bg-white border border-stone-400 px-1.5 py-1 text-[11px] h-7 rounded-none focus:outline-none focus:border-stone-900"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[9px] font-bold text-stone-700">बुझाउनुपर्ने मिति:</label>
              <div className="flex gap-1">
                {[2, 4, 7, 10, 15].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => updateField('dueDate', inputDate(d))}
                    className="border border-stone-400 px-1 py-0.2 text-[8px] font-bold hover:bg-stone-900 hover:text-white transition-colors cursor-pointer"
                  >
                    {toNepaliDigits(d)}दिन
                  </button>
                ))}
              </div>
            </div>
            <NepaliDatePickerInput
              value={formData.dueDate}
              onChange={(val) => updateField('dueDate', val)}
              inputClassName="w-full bg-white border border-stone-400 px-1.5 py-1 text-[11px] h-7 font-semibold text-rose-800 rounded-none focus:outline-none focus:border-stone-900"
            />
          </div>
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* Primary Specs & Order Info (No inner borders)                          */}
      {/* --------------------------------------------------------------------- */}
      <div className="p-3 border-b border-stone-900 space-y-2.5 text-xs">
        {/* Top: 4 Primary Specs (Machine removed from here as it is selected per row in details table) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[9px] font-bold text-stone-700 mb-1">अर्डर संख्या *:</label>
            <input
              type="number"
              min="1"
              required
              value={formData.quantity}
              onChange={(e) => updateField('quantity', Number(e.target.value))}
              className="w-full bg-transparent border border-stone-400 focus:border-stone-900 px-2 py-1 font-bold text-stone-900 rounded-none"
            />
          </div>

          <div>
            <label className="block text-[9px] font-bold text-stone-700 mb-1">एकाइ:</label>
            <select
              value={formData.measurementUnit}
              onChange={(e) => updateField('measurementUnit', e.target.value)}
              className="w-full bg-transparent border border-stone-400 focus:border-stone-900 px-1.5 py-1 text-xs rounded-none"
            >
              {units.length > 0 ? (
                units.map((u) => (
                  <option key={u.id} value={u.abbreviation || u.title || u.nameNepali || u.name}>
                    {u.nameNepali || u.title || u.name} ({u.abbreviation || 'थान'})
                  </option>
                ))
              ) : (
                <>
                  <option value="थान">थान (Pcs)</option>
                  <option value="प्रति">प्रति (Copies)</option>
                  <option value="रिम">रिम (Reams)</option>
                  <option value="सेट">सेट (Sets)</option>
                </>
              )}
            </select>
          </div>

          <div>
            <label className="block text-[9px] font-bold text-stone-700 mb-1">तयारी साइज:</label>
            <select
              value={formData.preparedSize}
              onChange={(e) => updateField('preparedSize', e.target.value)}
              className="w-full bg-transparent border border-stone-400 focus:border-stone-900 px-1.5 py-1 text-xs rounded-none"
            >
              <option value="">साइज छान्नुहोस्...</option>
              {pageSizes.length > 0 ? (
                pageSizes.map((ps) => {
                  const dim = ps.detail?.dimensions ? ` (${ps.detail.dimensions})` : '';
                  return (
                    <option key={ps.id} value={ps.title}>
                      {ps.title}{dim}
                    </option>
                  );
                })
              ) : (
                DEFAULT_PAGE_SIZES.map((s) => {
                  const val = s.split(' ')[0];
                  return (
                    <option key={s} value={val}>
                      {s}
                    </option>
                  );
                })
              )}
              {formData.preparedSize &&
                !pageSizes.some((ps) => ps.title === formData.preparedSize) &&
                !DEFAULT_PAGE_SIZES.some((s) => s.split(' ')[0] === formData.preparedSize || s === formData.preparedSize) && (
                  <option value={formData.preparedSize}>{formData.preparedSize}</option>
                )}
            </select>
          </div>

          <div>
            <label className="block text-[9px] font-bold text-stone-700 mb-1">प्राथमिकता:</label>
            <select
              value={formData.priority}
              onChange={(e) => updateField('priority', e.target.value as any)}
              className="w-full bg-transparent border border-stone-400 focus:border-stone-900 px-1.5 py-1 text-xs rounded-none font-semibold"
            >
              <option value="standard">साधारण (Standard)</option>
              <option value="rush">छिटो (Rush)</option>
              <option value="urgent">अति जरुरी (Urgent)</option>
            </select>
          </div>
        </div>

        {/* Bottom: Order Type & Material */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[9px] font-bold text-stone-700 mb-1">अर्डर प्रकार:</label>
            <select
              value={formData.orderType}
              onChange={(e) => updateField('orderType', e.target.value)}
              className="w-full bg-white border border-stone-400 focus:border-stone-900 px-1.5 py-1 text-xs rounded-none"
            >
              <option value="सामान्य छपाई">सामान्य छपाई (General Print)</option>
              <option value="पुस्तक / स्मारिका">पुस्तक / स्मारिका (Book / Journal)</option>
              <option value="क्यालेन्डर">क्यालेन्डर (Calendar)</option>
              <option value="ब्रोसर / पम्प्लेट">ब्रोसर / पम्प्लेट (Brochure / Flyer)</option>
              <option value="प्याकेजिङ बक्स">प्याकेजिङ बक्स (Packaging Box)</option>
              {orderTypes.map((ot) => (
                <option key={ot.id} value={ot.nameNepali || ot.title}>
                  {ot.nameNepali || ot.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[9px] font-bold text-stone-700 mb-1">प्रिन्ट मटेरियल:</label>
            <input
              type="text"
              value={formData.printMaterial}
              onChange={(e) => updateField('printMaterial', e.target.value)}
              placeholder="उदा. १३० जीएसएम आर्ट पेपर, ३०० जीएसएम कार्ड"
              className="w-full bg-white border border-stone-400 focus:border-stone-900 px-2 py-1 text-xs rounded-none"
            />
          </div>
        </div>

        {/* Bottom: Special Instructions */}
        <div className="pt-0.5">
          <label className="block text-[9px] font-bold text-stone-800 mb-1">
            विशेष निर्देशन (Special Instructions):
          </label>
          <textarea
            rows={2}
            value={formData.specialInstructions}
            onChange={(e) => updateField('specialInstructions', e.target.value)}
            placeholder="रङ, प्रुफ, प्याकिङ, डेलिभरी वा अन्य कुनै विशेष प्राविधिक निर्देशन लेख्नुहोस्..."
            className="w-full bg-stone-50/50 border border-stone-400 focus:border-stone-900 focus:ring-1 focus:ring-stone-900 p-2 text-xs rounded-none"
          />
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* ROW 5: SPECIFICATIONS TABLE (Sharp solid borders, 11 columns)          */}
      {/* --------------------------------------------------------------------- */}
      <div className="overflow-x-auto border-b border-stone-900">
        <table className="w-full min-w-[1250px] table-fixed border-collapse text-[10px] leading-tight font-sans">
          <colgroup>
            <col style={{ width: '12%' }} />
            <col style={{ width: '12%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: '6%' }} />
            <col style={{ width: '8%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '8%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '7%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '10%' }} />
          </colgroup>
          <thead>
            <tr className="bg-[#efefe5] text-stone-900 border-b border-stone-900">
              {productionHeaders.map((h, i) => (
                <th
                  key={i}
                  className="border-r border-stone-800 last:border-r-0 px-2 py-2 text-left font-bold text-[10px]"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {formData.specRows.map((row, idx) => (
              <tr key={idx} className="border-b border-stone-800 last:border-b-0 hover:bg-amber-50/20">
                <td className="border-r border-stone-800 p-0.5">
                  <input
                    type="text"
                    value={row.description}
                    onChange={(e) => handleRowChange(idx, 'description', e.target.value)}
                    className="w-full border-0 bg-transparent px-1.5 py-1 text-[11px] font-bold text-stone-900 focus:outline-none focus:bg-amber-50 rounded-none"
                  />
                </td>
                <td className="border-r border-stone-800 p-0.5">
                  <input
                    type="text"
                    value={row.paperQuality}
                    onChange={(e) => handleRowChange(idx, 'paperQuality', e.target.value)}
                    placeholder="आर्ट / म्यापलिथो"
                    className="w-full border-0 bg-transparent px-1.5 py-1 text-[10px] focus:outline-none focus:bg-amber-50 rounded-none"
                  />
                </td>
                <td className="border-r border-stone-800 p-0.5">
                  <input
                    type="text"
                    value={row.fullSheetSize}
                    onChange={(e) => handleRowChange(idx, 'fullSheetSize', e.target.value)}
                    placeholder="२३ x ३६"
                    className="w-full border-0 bg-transparent px-1.5 py-1 text-[10px] focus:outline-none focus:bg-amber-50 rounded-none"
                  />
                </td>
                <td className="border-r border-stone-800 p-0.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={row.gsm}
                    onChange={(e) => {
                      const normalized = normalizeGsmToEnglishNumber(e.target.value);
                      handleRowChange(idx, 'gsm', normalized);
                    }}
                    placeholder=""
                    className="w-full border-0 bg-transparent px-1 py-1 text-[11px] font-bold text-stone-900 focus:outline-none focus:bg-amber-50 rounded-none text-center font-mono"
                  />
                </td>
                <td className="border-r border-stone-800 p-0.5">
                  <input
                    type="text"
                    value={row.paperQuantity}
                    onChange={(e) => handleRowChange(idx, 'paperQuantity', e.target.value)}
                    placeholder="५ रिम"
                    className="w-full border-0 bg-transparent px-1.5 py-1 text-[10px] focus:outline-none focus:bg-amber-50 rounded-none"
                  />
                </td>
                <td className="border-r border-stone-800 p-0.5">
                  <input
                    type="text"
                    value={row.cutSize}
                    onChange={(e) => handleRowChange(idx, 'cutSize', e.target.value)}
                    placeholder="११.५ x १७.५"
                    className="w-full border-0 bg-transparent px-1.5 py-1 text-[10px] focus:outline-none focus:bg-amber-50 rounded-none"
                  />
                </td>
                <td className="border-r border-stone-800 p-0.5">
                  <input
                    type="text"
                    value={row.impressions}
                    onChange={(e) => handleRowChange(idx, 'impressions', e.target.value)}
                    placeholder="४०००"
                    className="w-full border-0 bg-transparent px-1.5 py-1 text-[10px] focus:outline-none focus:bg-amber-50 rounded-none"
                  />
                </td>
                <td className="border-r border-stone-800 p-0.5">
                  <input
                    type="text"
                    value={row.color}
                    onChange={(e) => handleRowChange(idx, 'color', e.target.value)}
                    placeholder="४ कलर"
                    className="w-full border-0 bg-transparent px-1.5 py-1 text-[10px] focus:outline-none focus:bg-amber-50 rounded-none"
                  />
                </td>
                <td className="border-r border-stone-800 p-0.5">
                  <input
                    type="text"
                    value={row.plateCount}
                    onChange={(e) => handleRowChange(idx, 'plateCount', e.target.value)}
                    placeholder="४"
                    className="w-full border-0 bg-transparent px-1.5 py-1 text-[10px] font-bold text-stone-800 focus:outline-none focus:bg-amber-50 rounded-none text-center"
                  />
                </td>
                <td className="border-r border-stone-800 p-0.5">
                  <select
                    value={row.machineName}
                    onChange={(e) => handleRowChange(idx, 'machineName', e.target.value)}
                    aria-label="मेसिन"
                    className="w-full border-0 bg-transparent px-1.5 py-1 text-[10px] focus:outline-none focus:bg-amber-50 rounded-none"
                  ><option value="">छान्नुहोस्</option>{machines.map(machine => { const name = machine.title || machine.nameNepali || machine.name || ''; return <option key={machine.id} value={name}>{name}</option>; })}</select>
                </td>
                <td className="p-0.5">
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={row.remarks}
                      onChange={(e) => handleRowChange(idx, 'remarks', e.target.value)}
                      placeholder="कैफियत"
                      className="w-full border-0 bg-transparent px-1.5 py-1 text-[10px] focus:outline-none focus:bg-amber-50 rounded-none"
                    />
                    {formData.specRows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(idx)}
                        title="हटाउनुहोस्"
                        className="p-1 text-stone-400 hover:text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Spec Rows Controller - Centered and lengthier button */}
      <div className="p-3 bg-stone-50 border-b border-stone-900 flex items-center justify-center">
        <button
          type="button"
          onClick={handleAddRow}
          className="w-full sm:w-2/3 md:w-1/2 max-w-xl py-2.5 px-6 bg-white border border-stone-900 text-stone-900 hover:bg-stone-950 hover:text-white transition-all text-xs font-bold tracking-wide flex items-center justify-center gap-2 rounded-none shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>थप कागज / स्पेसिफिकेशन पंक्ति थप्नुहोस् (Add New Row)</span>
        </button>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* ROW 6: POST-PRESS & FINISHING DETAILS (Direct replica of Image 1)     */}
      {/* --------------------------------------------------------------------- */}
      <div className="p-3 border-b border-stone-900 text-[11px] leading-relaxed space-y-2 bg-[#faf9f5]">
        <div className="font-bold text-stone-900 text-xs border-b border-stone-300 pb-1">
          पोष्ट-प्रेस तथा फिनिसिङ विवरण (Post-Print / Finishing):
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2 pt-1">
          <div className="flex items-center gap-1.5 border border-stone-300 bg-white p-1.5">
            <span className="font-bold text-[10px] text-stone-800 whitespace-nowrap">फोल्डिङ फर्म संख्या:</span>
            <input
              type="text"
              value={formData.finishing.foldingForms}
              onChange={(e) => updateFinishing('foldingForms', e.target.value)}
              placeholder=""
              className="w-full border-0 bg-transparent p-0 text-[10px] font-semibold focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 border border-stone-300 bg-white p-1.5">
            <span className="font-bold text-[10px] text-stone-800 whitespace-nowrap">जम्मा फोल्डिङ इम्प्रेसन:</span>
            <input
              type="text"
              value={formData.finishing.totalFolderImpression}
              onChange={(e) => updateFinishing('totalFolderImpression', e.target.value)}
              placeholder=""
              className="w-full border-0 bg-transparent p-0 text-[10px] font-semibold focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 border border-stone-300 bg-white p-1.5">
            <span className="font-bold text-[10px] text-stone-800 whitespace-nowrap">कभर लेमिनेसन:</span>
            <input
              type="text"
              value={formData.finishing.coverLamination ?? formData.finishing.lamination ?? ''}
              onChange={(e) => {
                updateFinishing('coverLamination', e.target.value);
                updateFinishing('lamination', e.target.value);
              }}
              placeholder=""
              className="w-full border-0 bg-transparent p-0 text-[10px] font-semibold focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 border border-stone-300 bg-white p-1.5">
            <span className="font-bold text-[10px] text-stone-800 whitespace-nowrap">बाइन्डिङ:</span>
            <input
              type="text"
              value={formData.finishing.binding}
              onChange={(e) => updateFinishing('binding', e.target.value)}
              placeholder=""
              className="w-full border-0 bg-transparent p-0 text-[10px] font-semibold focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 border border-stone-300 bg-white p-1.5">
            <label className="flex items-center gap-2 font-bold"><input type="checkbox" checked={!!formData.finishing.requiresNumbering} onChange={e => setFormData(prev => ({ ...prev, finishing: { ...prev.finishing, requiresNumbering: e.target.checked, numberingFrom: '', numberingTo: '' } }))} />नम्बरिङ आवश्यक छ</label>
          </div>
        </div>
        {formData.finishing.requiresNumbering && <div className="flex items-center gap-2">
          <input aria-label="नम्बरिङ सुरु" required inputMode="numeric" pattern="[0-9०-९]+" value={formData.finishing.numberingFrom || ''} onChange={e => updateFinishing('numberingFrom', e.target.value)} className="w-32 border border-stone-300 px-2" />
          <span>देखि</span>
          <input aria-label="नम्बरिङ अन्त्य" required inputMode="numeric" pattern="[0-9०-९]+" value={formData.finishing.numberingTo || ''} onChange={e => updateFinishing('numberingTo', e.target.value)} className="w-32 border border-stone-300 px-2" /><span>सम्म</span>
        </div>}
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* ROW 7: 4-COLUMN SIGNATURE BOXES (Exact sharp table edges, Image 1)     */}
      {/* --------------------------------------------------------------------- */}
      <div className="grid grid-cols-2 sm:grid-cols-4 bg-white text-xs">
        <div className="p-2.5 border-r border-b sm:border-b-0 border-stone-900 min-h-[72px] flex flex-col justify-between">
          <span className="font-bold text-[10px] text-stone-800">अर्डर दिनेको सही:</span>
          <div className="mt-4 border-t border-dotted border-stone-400 pt-1">
            <FuzzySuggestionInput
              value={formData.signatures.customerSign}
              onChange={(val) => updateSignature('customerSign', val)}
              placeholder="नाम / पद"
              customers={customers}
              employees={employees}
              filterType="employees"
              dropdownPlacement="auto"
              maxSuggestions={Number.MAX_SAFE_INTEGER}
              inputClassName="w-full border-0 bg-transparent p-0 text-[10px] text-stone-700 focus:outline-none placeholder:text-stone-300"
            />
          </div>
        </div>

        <div className="p-2.5 border-r sm:border-r border-b sm:border-b-0 border-stone-900 min-h-[72px] flex flex-col justify-between">
          <span className="font-bold text-[10px] text-stone-800">अपरेटरको सही:</span>
          <div className="mt-4 border-t border-dotted border-stone-400 pt-1">
            <FuzzySuggestionInput
              value={formData.signatures.operatorSign}
              onChange={(val) => updateSignature('operatorSign', val)}
              placeholder="नाम / मेसिन अपरेटर"
              customers={customers}
              employees={employees}
              filterType="employees"
              maxSuggestions={Number.MAX_SAFE_INTEGER}
              inputClassName="w-full border-0 bg-transparent p-0 text-[10px] text-stone-700 focus:outline-none placeholder:text-stone-300"
            />
          </div>
        </div>

        <div className="p-2.5 border-r border-stone-900 min-h-[72px] flex flex-col justify-between">
          <span className="font-bold text-[10px] text-stone-800">बाइन्डिङ गर्नेको सही:</span>
          <div className="mt-4 border-t border-dotted border-stone-400 pt-1">
            <FuzzySuggestionInput
              value={formData.signatures.bindingSign}
              onChange={(val) => updateSignature('bindingSign', val)}
              placeholder="नाम / बाइन्डर"
              customers={customers}
              employees={employees}
              filterType="employees"
              maxSuggestions={Number.MAX_SAFE_INTEGER}
              inputClassName="w-full border-0 bg-transparent p-0 text-[10px] text-stone-700 focus:outline-none placeholder:text-stone-300"
            />
          </div>
        </div>

        <div className="p-2.5 min-h-[72px] flex flex-col justify-between">
          <span className="font-bold text-[10px] text-stone-800">प्रमाणित गर्नेको सही:</span>
          <div className="mt-4 border-t border-dotted border-stone-400 pt-1">
            <FuzzySuggestionInput
              value={formData.signatures.approverSign}
              onChange={(val) => updateSignature('approverSign', val)}
              placeholder="नाम / सुपरभाइजर"
              customers={customers}
              employees={employees}
              filterType="employees"
              maxSuggestions={Number.MAX_SAFE_INTEGER}
              inputClassName="w-full border-0 bg-transparent p-0 text-[10px] text-stone-700 focus:outline-none placeholder:text-stone-300"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
