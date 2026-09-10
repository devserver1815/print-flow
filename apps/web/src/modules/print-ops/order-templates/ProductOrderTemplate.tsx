import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Plus, Trash2, ChevronDown, ExternalLink } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { ProductOrderFormData, ProductOrderRow } from './types';
import { inputDate } from './defaults';
import { toNepaliDigits } from '../../../locales/i18n';
import { api, Item, Customer, Employee, WorkflowTemplate, Department } from '../../../services/api';
import { NepaliDatePickerInput } from '../../../components/NepaliDatePickerInput';
import { FuzzySuggestionInput } from '../../../components/FuzzySuggestionInput';
import { WorkflowStageSelector } from '../WorkflowStageSelector';

interface ProductOrderTemplateProps {
  formData: ProductOrderFormData;
  setFormData: React.Dispatch<React.SetStateAction<ProductOrderFormData>>;
  catalogItems?: Item[];
  clientAndContactDisplay?: string;
  orderNumberPreview?: string;
  customers?: Customer[];
  employees?: Employee[];
  units?: Array<{ id: string | number; title?: string; nameNepali?: string; abbreviation?: string; name?: string }>;
  workflowTemplates?: WorkflowTemplate[];
  departments?: Department[];
}


export const ProductOrderTemplate: React.FC<ProductOrderTemplateProps> = ({
  formData,
  setFormData,
  catalogItems = [],
  clientAndContactDisplay = '',
  orderNumberPreview = 'PRD-NEW',
  customers,
  employees,
  units: propUnits,
  workflowTemplates = [],
  departments = [],
}) => {
  const { data: fetchedUnits = [] } = useQuery({
    queryKey: ['parameters', 'measurement_unit'],
    queryFn: () => api.getParameters('measurement_unit'),
    enabled: !propUnits || propUnits.length === 0,
  });

  const allUnits = propUnits && propUnits.length > 0 ? propUnits : fetchedUnits;

  const availableUnits = useMemo(() => {
    const list = [
      { value: 'थान', label: 'थान' },
      { value: 'प्रति', label: 'प्रति' },
      { value: 'रिम', label: 'रिम' },
      { value: 'प्याकेट', label: 'प्याकेट' },
      { value: 'सेट', label: 'सेट' },
      { value: 'रोल', label: 'रोल' },
      { value: 'केजी', label: 'केजी' },
      { value: 'पाता', label: 'पाता' },
      { value: 'वर्ग फिट', label: 'वर्ग फिट' },
    ];
    if (allUnits.length > 0) {
      (allUnits as any[]).forEach((u) => {
        const val = u.abbreviation || u.title || u.nameNepali || u.name || u.slug;
        if (val && !list.some((item) => item.value === val)) {
          list.push({ value: val, label: u.nameNepali || u.title || u.name || val });
        }
      });
    }
    return list;
  }, [allUnits]);

  const totalQuantity = useMemo(() => {
    return formData.rows.reduce((sum, r) => sum + (parseFloat(r.quantity) || 0), 0);
  }, [formData.rows]);

  const updateField = <K extends keyof ProductOrderFormData>(key: K, value: ProductOrderFormData[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const [activeDropdownRow, setActiveDropdownRow] = useState<number | null>(null);
  const dropdownRef = useRef<HTMLTableCellElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setActiveDropdownRow(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getFilteredCatalogItems = (searchText: string) => {
    const q = (searchText || '').trim().toLowerCase();
    if (!q) return catalogItems.filter(item => item.isActive).slice(0, 10);
    return catalogItems
      .filter(item => item.isActive)
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          (item.sku && item.sku.toLowerCase().includes(q))
      )
      .slice(0, 10);
  };

  const updateSignature = (key: keyof ProductOrderFormData['signatures'], value: string) => {
    setFormData((prev) => ({
      ...prev,
      signatures: { ...prev.signatures, [key]: value },
    }));
  };

  const handleRowChange = (index: number, field: keyof ProductOrderRow, value: any) => {
    setFormData((prev) => ({
      ...prev,
      rows: prev.rows.map((r, i) => (i === index ? { ...r, [field]: value } : r)),
    }));
  };

  const handleSelectCatalogItem = (index: number, itemId: string) => {
    const item = catalogItems.find((ci) => ci.id === itemId);
    if (!item) return;

    setFormData((prev) => ({
      ...prev,
      rows: prev.rows.map((r, i) =>
        i === index
          ? {
              ...r,
              itemId: item.id,
              description: item.title,
              unit: 'थान',
              source: 'store',
            }
          : r
      ),
    }));
  };

  const handleAddRow = () => {
    const nextSn = formData.rows.length + 1;
    const newRow: ProductOrderRow = {
      sn: nextSn,
      description: '',
      quantity: '',
      unit: 'थान',
      source: '',
      remarks: '',
    };
    setFormData((prev) => ({ ...prev, rows: [...prev.rows, newRow] }));
  };

  const handleRemoveRow = (index: number) => {
    if (formData.rows.length <= 1) return;
    setFormData((prev) => ({
      ...prev,
      rows: prev.rows
        .filter((_, i) => i !== index)
        .map((r, idx) => ({ ...r, sn: idx + 1 })),
    }));
  };

  return (
    <div className="order-sheet w-full bg-white shadow-sm border border-t-0 border-stone-900 rounded-none text-stone-950 font-sans text-xs leading-tight select-text">
      {/* --------------------------------------------------------------------- */}
      {/* TOP HEADER: Order Number, Customer, Purpose, Dates                    */}
      {/* --------------------------------------------------------------------- */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_82mm] border-b border-stone-900">
        <div className="p-3 border-b md:border-b-0 md:border-r border-stone-900 flex flex-col justify-between space-y-2">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold tracking-widest text-stone-600 uppercase">
                प्रिन्टफ्लो · सामान / उत्पादन अर्डर फारम (Product Order Sheet)
              </span>
              <span className="text-[9px] bg-stone-100 px-2 py-0.5 border border-stone-400 font-semibold">
                भौतिक भौचर ढाँचा (१५ पङ्क्ति)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-stone-800">
                  ग्राहकको नाम (Customer Name):
                </label>
                <div className="p-1.5 bg-stone-50 border border-stone-300 font-semibold text-stone-900 min-h-[30px] flex items-center">
                  {clientAndContactDisplay || <span className="text-stone-400 font-normal">माथि ग्राहक चयन गर्नुहोस्...</span>}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-stone-800">
                  आपूर्ति / डेलिभरी ठेगाना:
                </label>
                <input
                  type="text"
                  value={formData.deliveryAddress}
                  onChange={(e) => updateField('deliveryAddress', e.target.value)}
                  placeholder="उदा. अनामनगर, काठमाडौं"
                  className="w-full bg-transparent border border-stone-400 focus:border-stone-900 px-2 py-1.5 font-medium text-xs text-stone-900 rounded-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1 min-h-0 pt-0.5">
            <label className="block text-[10px] font-bold text-stone-800">
              सामान माग / अर्डरको शीर्षक वा प्रयोजन *:
            </label>
            <input
              type="text"
              required
              value={formData.orderTitle}
              onChange={(e) => {
                updateField('orderTitle', e.target.value);
                updateField('jobTitle', e.target.value);
              }}
              placeholder="उदा. कार्यालय स्टेशनरी तथा प्याकेजिङ सामान माग"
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
                {[1, 3, 5, 7, 10].map((d) => (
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
      {/* ROW 2: Priority & Instructions                                        */}
      {/* --------------------------------------------------------------------- */}
      <div className="grid grid-cols-1 sm:grid-cols-4 border-b border-stone-900 text-xs">
        <div className="p-2 border-b sm:border-b-0 sm:border-r border-stone-900">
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

        <div className="p-2 sm:col-span-3">
          <label className="block text-[9px] font-bold text-stone-700 mb-1">
            विशेष निर्देशन / सामान कैफियत (Instructions):
          </label>
          <input
            type="text"
            value={formData.specialInstructions}
            onChange={(e) => updateField('specialInstructions', e.target.value)}
            placeholder="सामानको गुणस्तर, ब्रान्ड, प्याकिङ वा डेलिभरी निर्देशन..."
            className="w-full bg-transparent border border-stone-400 focus:border-stone-900 px-2 py-1 text-xs rounded-none"
          />
        </div>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* ROW 3: PRODUCT ORDER SPECIFICATION TABLE (Image 2 Replica)            */}
      {/* Sharp borders, 15 numbered rows, Khareed/Store Source check columns   */}
      {/* --------------------------------------------------------------------- */}
      <div className="overflow-x-auto border-b border-stone-900">
        <table className="w-full min-w-[760px] table-fixed border-collapse text-[11px] leading-tight font-sans">
          <colgroup>
            <col style={{ width: '6%' }} />  {/* क्र.सं. */}
            <col style={{ width: '44%' }} /> {/* सामानको विवरण */}
            <col style={{ width: '12%' }} /> {/* परिमाण */}
            <col style={{ width: '12%' }} /> {/* ईकाई */}
            <col style={{ width: '9%' }} />  {/* खरिद */}
            <col style={{ width: '9%' }} />  {/* स्टोर */}
            <col style={{ width: '8%' }} />  {/* कार्य / हटाउने */}
          </colgroup>
          <thead>
            {/* Main Header Row */}
            <tr className="bg-[#efefe5] text-stone-900 border-b border-stone-900">
              <th
                rowSpan={2}
                className="border-r border-stone-800 px-1.5 py-2 text-center font-bold text-[11px]"
              >
                क्र.सं.
              </th>
              <th
                rowSpan={2}
                className="border-r border-stone-800 px-2 py-2 text-left font-bold text-[11px]"
              >
                सामानको विवरण (Description of Goods)
              </th>
              <th
                rowSpan={2}
                className="border-r border-stone-800 px-2 py-2 text-center font-bold text-[11px]"
              >
                परिमाण (Qty)
              </th>
              <th
                rowSpan={2}
                className="border-r border-stone-800 px-2 py-2 text-center font-bold text-[11px]"
              >
                ईकाई (Unit)
              </th>
              <th
                colSpan={2}
                className="border-r border-stone-800 border-b border-stone-800 px-2 py-1 text-center font-bold text-[11px]"
              >
                सामानको स्रोत (Source)
              </th>
              <th
                rowSpan={2}
                className="px-1 py-2 text-center font-bold text-[10px] text-stone-600"
              >
                कार्य
              </th>
            </tr>
            {/* Sub-header row for Purchase vs Store */}
            <tr className="bg-[#e7e6dc] text-stone-900 border-b border-stone-900">
              <th className="border-r border-stone-800 px-1 py-1 text-center font-bold text-[10px]">
                खरिद
              </th>
              <th className="border-r border-stone-800 px-1 py-1 text-center font-bold text-[10px]">
                स्टोर
              </th>
            </tr>
          </thead>
          <tbody>
            {formData.rows.map((row, idx) => (
              <tr
                key={idx}
                className="border-b border-stone-800 last:border-b-0 hover:bg-stone-50 transition-colors"
              >
                {/* 1. क्र.सं. */}
                <td className="border-r border-stone-800 px-1 py-1 text-center font-bold text-stone-700 bg-stone-50/40">
                  {toNepaliDigits(row.sn)}
                </td>

                {/* 2. सामानको विवरण */}
                <td
                  className="border-r border-stone-800 p-0.5 relative"
                  ref={activeDropdownRow === idx ? dropdownRef : undefined}
                >
                  <div className="flex items-center relative">
                    <input
                      type="text"
                      value={row.description}
                      onChange={(e) => {
                        handleRowChange(idx, 'description', e.target.value);
                        handleRowChange(idx, 'itemId', undefined);
                        setActiveDropdownRow(idx);
                      }}
                      onFocus={() => setActiveDropdownRow(idx)}
                      placeholder=""
                      className="w-full border-0 bg-transparent px-1.5 py-1 pr-6 text-xs font-semibold text-stone-900 focus:outline-none focus:bg-amber-50 rounded-none"
                    />
                    {catalogItems.length > 0 && (
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => setActiveDropdownRow(activeDropdownRow === idx ? null : idx)}
                        className="absolute right-1 text-stone-400 hover:text-stone-900 p-0.5 cursor-pointer"
                        title="सामान सुझाव हेर्नुहोस्"
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${
                            activeDropdownRow === idx ? 'rotate-180 text-stone-950 font-bold' : ''
                          }`}
                        />
                      </button>
                    )}
                  </div>

                  {activeDropdownRow === idx && (
                    <div className="relative mt-0.5 w-full min-w-[200px] max-h-48 overflow-y-auto bg-white border border-stone-900 shadow-2xl z-50 divide-y divide-stone-100 rounded-none">
                      <div className="bg-stone-100 px-2 py-1 text-[10px] font-bold text-stone-600 uppercase tracking-wider flex justify-between">
                        <span>सुझाव सामान सूची (Catalog Suggestions)</span>
                        <span className="text-[9px] text-stone-400 font-normal">वा नयाँ टाइप गर्नुहोस्</span>
                      </div>
                      {getFilteredCatalogItems(row.description).map((ci) => (
                        <button
                          key={ci.id}
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            handleSelectCatalogItem(idx, ci.id);
                            setActiveDropdownRow(null);
                          }}
                          className="w-full px-2.5 py-1.5 text-left text-xs hover:bg-amber-50 flex items-center justify-between group transition-colors"
                        >
                          <div>
                            <p className="font-bold text-stone-900 group-hover:text-stone-950">
                              {ci.title}
                            </p>
                            <p className="text-[9px] text-stone-500">
                              SKU: {ci.sku || 'N/A'} {ci.category ? `| वर्ग: ${ci.category}` : ''}
                            </p>
                          </div>
                          <span className="text-[9px] bg-stone-100 group-hover:bg-amber-100 px-1.5 py-0.5 font-bold text-stone-700 border border-stone-300">
                            छान्नुहोस्
                          </span>
                        </button>
                      ))}
                      {getFilteredCatalogItems(row.description).length === 0 && (
                        <div className="p-2 text-center text-[10px] text-stone-500 italic">
                          अर्डर सुरक्षित गरेपछि नयाँ सामान ड्राफ्ट सूचीमा राखिनेछ।
                          <Link to="/inventory?tab=items" target="_blank" className="block mt-1 font-bold underline">वस्तु सूचीमा थप्न समीक्षा गर्नुहोस्</Link>
                        </div>
                      )}
                    </div>
                  )}
                </td>

                {/* 3. परिमाण */}
                <td className="border-r border-stone-800 p-0.5">
                  <input
                    type="text"
                    value={row.quantity}
                    onChange={(e) => handleRowChange(idx, 'quantity', e.target.value)}
                    placeholder="०"
                    className="w-full border-0 bg-transparent px-1 py-1 text-xs font-bold text-center text-teal-800 focus:outline-none focus:bg-amber-50 rounded-none"
                  />
                </td>

                {/* 4. ईकाई */}
                <td className="border-r border-stone-800 p-0.5">
                  <select
                    value={row.unit || 'थान'}
                    onChange={(e) => handleRowChange(idx, 'unit', e.target.value)}
                    className="w-full border-0 bg-transparent px-1 py-1 text-xs text-center font-medium text-stone-900 focus:outline-none focus:bg-amber-50 rounded-none cursor-pointer"
                  >
                    {availableUnits.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                    {row.unit && !availableUnits.some((u) => u.value === row.unit) && (
                      <option value={row.unit}>{row.unit}</option>
                    )}
                  </select>
                </td>

                {/* 5. स्रोत: खरिद (Purchase) */}
                <td className="border-r border-stone-800 p-0.5 text-center bg-stone-50/20">
                  <label className="inline-flex items-center justify-center w-full h-full cursor-pointer py-1">
                    <input
                      type="checkbox"
                      checked={row.source === 'purchase'}
                      onChange={(e) =>
                        handleRowChange(idx, 'source', e.target.checked ? 'purchase' : '')
                      }
                      className="w-4 h-4 rounded-none text-stone-900 border-stone-500 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                    />
                  </label>
                </td>

                {/* 6. स्रोत: स्टोर (Store) */}
                <td className="border-r border-stone-800 p-0.5 text-center bg-stone-50/20">
                  <label className="inline-flex items-center justify-center w-full h-full cursor-pointer py-1">
                    <input
                      type="checkbox"
                      checked={row.source === 'store'}
                      onChange={(e) =>
                        handleRowChange(idx, 'source', e.target.checked ? 'store' : '')
                      }
                      className="w-4 h-4 rounded-none text-stone-900 border-stone-500 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                    />
                  </label>
                </td>

                {/* 7. कार्य / हटाउने */}
                <td className="p-0.5 text-center">
                  <button
                    type="button"
                    aria-label={`Remove row ${idx + 1}`}
                    disabled={formData.rows.length <= 1}
                    onClick={() => handleRemoveRow(idx)}
                    title="पङ्क्ति हटाउनुहोस्"
                    className="p-1 text-stone-400 hover:text-rose-700 disabled:opacity-20 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5 mx-auto" />
                  </button>
                </td>
              </tr>
            ))}

            {/* Merged row with centered add row button just above total row */}
            <tr className="border-t border-stone-800 bg-stone-50 hover:bg-stone-100 transition-colors print:hidden">
              <td colSpan={7} className="p-2 text-center">
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="w-full sm:w-2/3 md:w-1/2 max-w-xl py-2 px-6 bg-white border border-stone-900 text-stone-900 hover:bg-stone-950 hover:text-white transition-all text-xs font-bold tracking-wide inline-flex items-center justify-center gap-2 rounded-none shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>थप सामान पङ्क्ति थप्नुहोस् (Add New Row)</span>
                </button>
              </td>
            </tr>
          </tbody>

          {/* Total Footer Row */}
          <tfoot>
            <tr className="border-t-2 border-stone-900 bg-[#efefe5] text-stone-900 font-bold text-xs">
              <td colSpan={2} className="border-r border-stone-800 px-2 py-2 text-right uppercase tracking-wider font-bold">
                जम्मा परिमाण (Total Quantity):
              </td>
              <td className="border-r border-stone-800 px-2 py-2 text-center font-mono font-black text-teal-800 text-sm">
                {toNepaliDigits(totalQuantity)}
              </td>
              <td colSpan={4} className="px-2 py-2 text-stone-600 text-[10px] font-semibold">
                {toNepaliDigits(formData.rows.length)} वटा सामान सूचीकृत
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* --------------------------------------------------------------------- */}
      {/* ROW 4: 2-COLUMN SIGNATURE BOXES (Matching Image 3 - Name & Signature) */}
      {/* --------------------------------------------------------------------- */}
      <div className="grid grid-cols-1 sm:grid-cols-2 bg-white text-xs">
        {/* Left Box: Order Receiver */}
        <div className="p-4 border-b sm:border-b-0 sm:border-r border-stone-900 min-h-[90px] flex flex-col justify-center space-y-3.5">
          <div className="flex items-center gap-2 border-b border-dotted border-stone-400 pb-1">
            <span className="text-[11px] font-bold text-stone-900 whitespace-nowrap">
              अर्डर लिनेको नाम:
            </span>
            <FuzzySuggestionInput
              value={formData.signatures.receiverName}
              onChange={(val) => updateSignature('receiverName', val)}
              placeholder="नाम लेख्नुहोस्"
              customers={customers}
              employees={employees}
              filterType="all"
            />
          </div>
          <div className="flex items-center gap-2 border-b border-dotted border-stone-400 pb-1">
            <span className="text-[11px] font-bold text-stone-900 whitespace-nowrap">
              अर्डर लिनेको सहि:
            </span>
            <input
              type="text"
              value={formData.signatures.receiverSign || ''}
              onChange={(e) => updateSignature('receiverSign', e.target.value)}
              placeholder="सही / दस्तखत"
              className="w-full border-0 bg-transparent p-0 text-xs text-stone-800 focus:outline-none placeholder:text-stone-300"
            />
          </div>
        </div>

        {/* Right Box: Certified / Approver */}
        <div className="p-4 min-h-[90px] flex flex-col justify-center space-y-3.5 bg-stone-50/20">
          <div className="flex items-center gap-2 border-b border-dotted border-stone-400 pb-1">
            <span className="text-[11px] font-bold text-stone-900 whitespace-nowrap">
              प्रमाणित गर्नेको नाम:
            </span>
            <FuzzySuggestionInput
              value={formData.signatures.approverName}
              onChange={(val) => updateSignature('approverName', val)}
              placeholder="प्रमाणितकर्ताको नाम"
              customers={customers}
              employees={employees}
              filterType="all"
            />
          </div>
          <div className="flex items-center gap-2 border-b border-dotted border-stone-400 pb-1">
            <span className="text-[11px] font-bold text-stone-900 whitespace-nowrap">
              प्रमाणित गर्नेको सहि:
            </span>
            <input
              type="text"
              value={formData.signatures.approverSign || ''}
              onChange={(e) => updateSignature('approverSign', e.target.value)}
              placeholder="सही / दस्तखत"
              className="w-full border-0 bg-transparent p-0 text-xs text-stone-800 focus:outline-none placeholder:text-stone-300"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
