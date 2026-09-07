import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Search,
  Check,
  UserPlus,
  Save,
  Printer,
  FileText,
  Calendar,
  Layers,
  Sparkles,
} from 'lucide-react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { api, Customer, SetupParameter, JobOrder } from '../../services/api';
import { t, toNepaliDigits, formatNepaliCurrency } from '../../locales/i18n';

interface ProductionSpecItem {
  description: string;
  pageCount: string;
  paperQuality: string;
  fullSheetSize: string;
  gsm: string;
  paperQuantity: string;
  cutSize: string;
  impressions: string;
  plateCount: string;
  color: string;
  machineName: string;
  remarks: string;
}

const blankSpecItem = (index: number): ProductionSpecItem => ({
  description: `कागज ${index + 1}`,
  pageCount: '',
  paperQuality: 'आर्ट पेपर',
  fullSheetSize: '२३ x ३६ इन्च',
  gsm: '१३०',
  paperQuantity: '',
  cutSize: '',
  impressions: '',
  plateCount: '',
  color: '४ कलर (CMYK)',
  machineName: '',
  remarks: '',
});

const calculateDateString = (daysOffset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().split('T')[0];
};

const inputBaseClass =
  'w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 placeholder:font-normal shadow-xs transition-all hover:bg-slate-50 hover:border-slate-300 focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600';

const labelBaseClass = 'block text-xs font-bold text-slate-700 mb-1.5';

const tableInputClass =
  'text-xs px-2.5 py-1.5 rounded-lg border border-slate-200/90 bg-slate-50/70 text-slate-900 font-semibold placeholder:text-slate-400 placeholder:font-normal transition-all hover:bg-slate-50 hover:border-slate-300 focus:outline-none focus:bg-white focus:ring-1 focus:ring-teal-600/20 focus:border-teal-600';

export const NewOrderPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Queries for setup parameters and existing customers
  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => api.getCustomers(),
  });

  const { data: units = [] } = useQuery({
    queryKey: ['parameters', 'measurement_unit'],
    queryFn: () => api.getParameters('measurement_unit'),
  });

  const { data: machines = [] } = useQuery({
    queryKey: ['parameters', 'machine'],
    queryFn: () => api.getParameters('machine'),
  });

  const { data: orderTypes = [] } = useQuery({
    queryKey: ['order-types'],
    queryFn: api.getOrderTypes,
  });

  // Client Selection State
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [isAddingNewCustomer, setIsAddingNewCustomer] = useState(false);
  const [customerForm, setCustomerForm] = useState({
    companyName: '',
    contactPerson: '',
    mobile: '',
    pan: '',
    email: '',
    address: '',
  });

  // Filter Customers
  const filteredCustomers = useMemo(() => {
    if (!customerSearch.trim()) return [];
    const q = customerSearch.toLowerCase();
    return customers.filter(
      (c) =>
        (c.companyName && c.companyName.toLowerCase().includes(q)) ||
        c.contactPerson.toLowerCase().includes(q) ||
        (c.mobile && c.mobile.includes(q)) ||
        (c.pan && c.pan.includes(q))
    );
  }, [customers, customerSearch]);

  // Main Order Form State
  const [orderDate, setOrderDate] = useState(calculateDateString(0));
  const [dueDate, setDueDate] = useState(calculateDateString(4));
  const [jobTitle, setJobTitle] = useState('');
  const [orderTypeId, setOrderTypeId] = useState<string>('standard');
  const [priority, setPriority] = useState<'standard' | 'rush' | 'urgent'>('standard');
  const [quantity, setQuantity] = useState<number>(1000);
  const [measurementUnit, setMeasurementUnit] = useState<string>('थान');
  const [selectedMachine, setSelectedMachine] = useState<string>('');
  const [preparedSize, setPreparedSize] = useState<string>('A4 (210 x 297 mm)');
  const [initialDepartment, setInitialDepartment] = useState<string>('design');
  const [unitPrice, setUnitPrice] = useState<number>(3.5);

  // Dynamic Type-Specific Fields
  const [typeFields, setTypeFields] = useState<Record<string, string>>({
    bookBinding: 'Perfect Binding',
    bookTotalPages: '१२०',
    calendarYear: '२०८२',
    calendarFormat: 'भित्ते क्यालेन्डर (Wall Calendar)',
    stampText: '',
    stampSize: '२ x १ इन्च',
  });

  // Specification Grid Rows
  const [specRows, setSpecRows] = useState<ProductionSpecItem[]>([
    blankSpecItem(0),
    blankSpecItem(1),
  ]);

  // Post-Press / Finishing State
  const [finishingForm, setFinishingForm] = useState({
    foldingForms: '',
    totalImpressions: '',
    numberingFrom: '',
    numberingTo: '',
    lamination: 'थर्मल म्याट लेमिनेसन',
    binding: 'गम बाइन्डिङ / प्याकिङ',
    finalQuantity: '',
    specialInstructions: '',
    internalNotes: '',
  });

  const createCustomerMutation = useMutation({
    mutationFn: api.createCustomer,
    onSuccess: (newCust) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      setSelectedCustomerId(newCust.id);
      setCustomerForm({
        companyName: newCust.companyName || '',
        contactPerson: newCust.contactPerson,
        mobile: newCust.mobile || '',
        pan: newCust.pan || '',
        email: newCust.email || '',
        address: newCust.address || '',
      });
      setIsAddingNewCustomer(false);
    },
  });

  const createOrderMutation = useMutation({
    mutationFn: api.createOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      alert('नयाँ अर्डर सफलतापूर्वक दर्ता भयो!');
      navigate('/orders');
    },
    onError: (err: any) => {
      alert(err.message || 'अर्डर दर्ता गर्न सकिएन');
    },
  });

  // Handler for row change
  const handleRowChange = (index: number, field: keyof ProductionSpecItem, value: string) => {
    setSpecRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  };

  const handleAddRow = () => {
    setSpecRows((prev) => [...prev, blankSpecItem(prev.length)]);
  };

  const handleRemoveRow = (index: number) => {
    if (specRows.length <= 1) return;
    setSpecRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSelectCustomer = (cust: Customer) => {
    setSelectedCustomerId(cust.id);
    setCustomerForm({
      companyName: cust.companyName || '',
      contactPerson: cust.contactPerson,
      mobile: cust.mobile || '',
      pan: cust.pan || '',
      email: cust.email || '',
      address: cust.address || '',
    });
    setCustomerSearch(cust.companyName || cust.contactPerson);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!jobTitle.trim()) {
      alert('कृपया कामको नाम वा शीर्षक अनिवार्य राख्नुहोस्।');
      return;
    }

    if (!selectedCustomerId && !customerForm.contactPerson.trim()) {
      alert('कृपया अर्डर दिने ग्राहक वा सम्पर्क व्यक्ति चयन गर्नुहोस्।');
      return;
    }

    let customerId = selectedCustomerId;
    let customerName = customerForm.companyName.trim() || customerForm.contactPerson.trim();

    // If customer is being manually entered without an ID, create it first
    if (!customerId && customerForm.contactPerson.trim()) {
      try {
        const created = await createCustomerMutation.mutateAsync({
          companyName: customerForm.companyName.trim() || undefined,
          contactPerson: customerForm.contactPerson.trim(),
          mobile: customerForm.mobile.trim() || undefined,
          pan: customerForm.pan.trim() || undefined,
          email: customerForm.email.trim() || undefined,
          address: customerForm.address.trim() || undefined,
        });
        customerId = created.id;
        customerName = created.companyName || created.contactPerson;
      } catch (err: any) {
        alert('नयाँ ग्राहक दर्ता गर्न सकिएन: ' + err.message);
        return;
      }
    }

    const totalPrice = Number(quantity || 1) * Number(unitPrice || 0);

    createOrderMutation.mutate({
      customerId: customerId || undefined,
      customerName,
      phone: customerForm.mobile || '',
      jobTitle: jobTitle.trim(),
      paperType: specRows[0]?.paperQuality || '१०० जीएसएम आर्ट पेपर',
      quantity: Number(quantity || 1),
      unitPrice: Number(unitPrice || 0),
      totalPrice,
      stage: 'नयाँ',
      currentDepartmentCode: initialDepartment || 'design',
      priority,
      deliveryDate: dueDate,
      productionItems: specRows,
      extraProductionDetails: {
        orderDate,
        dueDate,
        measurementUnit,
        selectedMachine,
        preparedSize,
        typeFields,
        finishing: finishingForm,
      },
      notes: finishingForm.internalNotes || finishingForm.specialInstructions || '',
    });
  };

  return (
    <div className="space-y-5 w-full pb-12">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <Link
            to="/orders"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 hover:text-teal-800 hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>अर्डर सूचीमा फर्कनुहोस्</span>
          </Link>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            {t.newOrder.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 font-medium mt-0.5">
            {t.newOrder.subtitle}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* ========================================================================= */}
        {/* SECTION 1: CLIENT & TIMELINE DETAILS                                      */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {/* Customer Selection Card */}
          <Card className="lg:col-span-2 p-5 border border-slate-200 bg-white shadow-sm space-y-4 rounded-2xl flex flex-col justify-between">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal-600" />
                {t.newOrder.clientAndContact}
              </h3>
              {selectedCustomerId ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCustomerId(null);
                    setCustomerSearch('');
                    setCustomerForm({
                      companyName: '',
                      contactPerson: '',
                      mobile: '',
                      pan: '',
                      email: '',
                      address: '',
                    });
                  }}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  ग्राहक बदल्नुहोस्
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAddingNewCustomer(!isAddingNewCustomer)}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline flex items-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {isAddingNewCustomer ? 'खोज सूची हेर्नुहोस्' : 'नयाँ ग्राहक दर्ता'}
                </button>
              )}
            </div>

            {/* Customer Search Bar */}
            {!selectedCustomerId && !isAddingNewCustomer && (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder={t.newOrder.clientSearchPlaceholder}
                    className="w-full text-xs sm:text-sm pl-10 pr-4 py-2.5 rounded-xl bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 placeholder:font-normal hover:bg-slate-50 hover:border-slate-300 focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600 shadow-xs transition-all"
                  />
                </div>

                {filteredCustomers.length > 0 && (
                  <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl bg-white shadow-lg divide-y divide-slate-100">
                    {filteredCustomers.map((cust) => (
                      <button
                        key={cust.id}
                        type="button"
                        onClick={() => handleSelectCustomer(cust)}
                        className="w-full px-4 py-2.5 text-left text-xs hover:bg-teal-50 flex items-center justify-between group"
                      >
                        <div>
                          <p className="font-bold text-slate-900 group-hover:text-teal-700">
                            {cust.companyName || cust.contactPerson}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            सम्पर्क: {cust.contactPerson} | फोन: {cust.mobile || 'नभएको'}
                          </p>
                        </div>
                        <Badge variant="teal">छान्नुहोस्</Badge>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Customer Form Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <div>
                <label className={labelBaseClass}>
                  कम्पनी वा फर्मको नाम
                </label>
                <input
                  type="text"
                  value={customerForm.companyName}
                  onChange={(e) => setCustomerForm({ ...customerForm, companyName: e.target.value })}
                  placeholder="उदा. एभरेष्ट पब्लिकेसन"
                  className={inputBaseClass}
                />
              </div>

              <div>
                <label className={labelBaseClass}>
                  सम्पर्क व्यक्ति *
                </label>
                <input
                  type="text"
                  required
                  value={customerForm.contactPerson}
                  onChange={(e) => setCustomerForm({ ...customerForm, contactPerson: e.target.value })}
                  placeholder="उदा. सन्तोष शर्मा"
                  className={inputBaseClass}
                />
              </div>

              <div>
                <label className={labelBaseClass}>
                  मोबाइल नम्बर *
                </label>
                <input
                  type="text"
                  value={customerForm.mobile}
                  onChange={(e) => setCustomerForm({ ...customerForm, mobile: e.target.value })}
                  placeholder="९८४१२३४५६७"
                  className={inputBaseClass}
                />
              </div>

              <div>
                <label className={labelBaseClass}>
                  प्यान / भ्याट नम्बर
                </label>
                <input
                  type="text"
                  value={customerForm.pan}
                  onChange={(e) => setCustomerForm({ ...customerForm, pan: e.target.value })}
                  placeholder="६०१२३४५६७"
                  className={inputBaseClass}
                />
              </div>
            </div>
          </Card>

          {/* Dates & Priority Card */}
          <Card className="p-5 border border-slate-200 bg-white shadow-sm space-y-4 rounded-2xl flex flex-col justify-between">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 border-b border-slate-100 pb-3">
              <Calendar className="w-4 h-4 text-teal-600" />
              समय तथा प्राथमिकता
            </h3>

            <div className="space-y-3.5 flex-1 flex flex-col justify-between">
              <div>
                <label className={labelBaseClass}>
                  {t.newOrder.orderDate} *
                </label>
                <input
                  type="date"
                  required
                  style={{ colorScheme: 'light' }}
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className={inputBaseClass}
                />
              </div>

              <div>
                <label className={labelBaseClass}>
                  {t.newOrder.dueDate} *
                </label>
                <input
                  type="date"
                  required
                  style={{ colorScheme: 'light' }}
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className={inputBaseClass}
                />

                {/* Quick Date / Deadline Selectors inside the Time Container */}
                <div className="flex items-center justify-between gap-1 mt-2 bg-slate-50/90 p-1.5 rounded-xl border border-slate-200/80 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-600 pl-1.5 shrink-0">समयसीमा:</span>
                  <div className="flex items-center gap-1 flex-wrap justify-end">
                    {[2, 4, 7, 10, 15].map((d) => {
                      const isSelected = dueDate === calculateDateString(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDueDate(calculateDateString(d))}
                          className={`px-2 py-1 text-xs font-bold rounded-lg transition-all ${
                            isSelected
                              ? 'bg-teal-600 text-white shadow-xs'
                              : 'text-slate-700 hover:bg-white hover:text-teal-700 hover:shadow-xs'
                          }`}
                        >
                          {toNepaliDigits(d)} दिन
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div>
                <label className={labelBaseClass}>
                  {t.newOrder.priority}
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className={inputBaseClass}
                >
                  <option value="standard" className="bg-white text-slate-900 py-1">साधारण (Standard)</option>
                  <option value="rush" className="bg-white text-slate-900 py-1">छिटो (Rush)</option>
                  <option value="urgent" className="bg-white text-slate-900 py-1">अति जरुरी (Urgent)</option>
                </select>
              </div>
            </div>
          </Card>
        </div>

        {/* ========================================================================= */}
        {/* SECTION 2: MAIN JOB ORDER SPECIFICATIONS                                  */}
        {/* ========================================================================= */}
        <Card className="p-5 border border-slate-200 bg-white shadow-sm space-y-4 rounded-2xl">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 border-b border-slate-100 pb-3">
            <Layers className="w-4 h-4 text-teal-600" />
            {t.newOrder.jobDescription}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className={labelBaseClass}>
                काम वा प्रोजेक्टको नाम *
              </label>
              <input
                type="text"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder={t.newOrder.projectTitlePlaceholder}
                className={inputBaseClass}
              />
            </div>

            <div>
              <label className={labelBaseClass}>
                {t.newOrder.orderType}
              </label>
              <select
                value={orderTypeId}
                onChange={(e) => setOrderTypeId(e.target.value)}
                className={inputBaseClass}
              >
                <option value="standard">सामान्य छपाई (General Print)</option>
                <option value="book">पुस्तक / स्मारिका (Book / Journal)</option>
                <option value="calendar">क्यालेन्डर (Calendar)</option>
                <option value="stamp">छाप / स्टाम्प (Rubber Stamp)</option>
                {orderTypes.map((ot) => (
                  <option key={ot.id} value={ot.code || ot.id}>
                    {ot.nameNepali}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5 pt-1">
            <div>
              <label className={labelBaseClass}>
                {t.newOrder.quantity} *
              </label>
              <input
                type="number"
                min="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className={`${inputBaseClass} font-bold text-teal-700`}
              />
            </div>

            <div>
              <label className={labelBaseClass}>
                {t.newOrder.unit}
              </label>
              <select
                value={measurementUnit}
                onChange={(e) => setMeasurementUnit(e.target.value)}
                className={inputBaseClass}
              >
                {units.length > 0 ? (
                  units.map((u) => (
                    <option key={u.id} value={u.slug || u.title}>
                      {u.title}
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
              <label className={labelBaseClass}>
                प्रति एकाइ दर (रु.)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={unitPrice}
                onChange={(e) => setUnitPrice(Number(e.target.value))}
                className={inputBaseClass}
              />
            </div>

            <div>
              <label className={labelBaseClass}>
                {t.newOrder.machine}
              </label>
              <select
                value={selectedMachine}
                onChange={(e) => setSelectedMachine(e.target.value)}
                className={inputBaseClass}
              >
                <option value="">छानिएको छैन</option>
                {machines.map((m) => (
                  <option key={m.id} value={m.title}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelBaseClass}>
                {t.newOrder.preparedSize}
              </label>
              <input
                type="text"
                value={preparedSize}
                onChange={(e) => setPreparedSize(e.target.value)}
                placeholder="A4, 210 x 297 mm"
                className={inputBaseClass}
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs bg-slate-50/80 px-4 py-3 rounded-xl border border-slate-200/80 shadow-xs">
            <span className="text-slate-700 font-bold text-xs sm:text-sm">अनुमानित कुल रकम:</span>
            <span className="text-base sm:text-lg font-black text-teal-800 font-mono">
              {formatNepaliCurrency(Number(quantity || 0) * Number(unitPrice || 0))}
            </span>
          </div>
        </Card>

        {/* ========================================================================= */}
        {/* SECTION 3: DYNAMIC TYPE-SPECIFIC SPECS                                    */}
        {/* ========================================================================= */}
        {orderTypeId === 'book' && (
          <Card className="p-5 border border-indigo-200 bg-indigo-50/40 shadow-sm space-y-4 rounded-2xl">
            <h4 className="font-bold text-indigo-950 text-xs uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              पुस्तक तथा स्मारिका सम्बन्धी विशेष विवरण
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
              <div>
                <label className={labelBaseClass}>बाइन्डिङ प्रकार</label>
                <select
                  value={typeFields.bookBinding}
                  onChange={(e) => setTypeFields({ ...typeFields, bookBinding: e.target.value })}
                  className={inputBaseClass}
                >
                  <option value="Perfect Binding">पर्फेक्ट गम बाइन्डिङ (Perfect Binding)</option>
                  <option value="Saddle Stitch">स्याडल स्टिच / पिन (Saddle Stitch)</option>
                  <option value="Hardcover / Case">हार्डकभर बाइन्डिङ (Case Binding)</option>
                  <option value="Spiral / Wire-O">स्पाइरल / वायर-ओ (Wire-O)</option>
                </select>
              </div>
              <div>
                <label className={labelBaseClass}>कुल पृष्ठ संख्या</label>
                <input
                  type="text"
                  value={typeFields.bookTotalPages}
                  onChange={(e) => setTypeFields({ ...typeFields, bookTotalPages: e.target.value })}
                  placeholder="उदा. १२८ पेज"
                  className={inputBaseClass}
                />
              </div>
              <div>
                <label className={labelBaseClass}>कभर कागज GSM</label>
                <input
                  type="text"
                  value={typeFields.bookCoverGsm || '२५० जीएसएम आर्ट कार्ड'}
                  onChange={(e) => setTypeFields({ ...typeFields, bookCoverGsm: e.target.value })}
                  className={inputBaseClass}
                />
              </div>
              <div>
                <label className={labelBaseClass}>भित्री पृष्ठ कागज</label>
                <input
                  type="text"
                  value={typeFields.bookInnerPaper || '८० जीएसएम म्यापलिथो'}
                  onChange={(e) => setTypeFields({ ...typeFields, bookInnerPaper: e.target.value })}
                  className={inputBaseClass}
                />
              </div>
            </div>
          </Card>
        )}

        {orderTypeId === 'calendar' && (
          <Card className="p-5 border border-amber-200 bg-amber-50/40 shadow-sm space-y-4 rounded-2xl">
            <h4 className="font-bold text-amber-950 text-xs uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-600" />
              क्यालेन्डर सम्बन्धी विशेष विवरण
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className={labelBaseClass}>क्यालेन्डर वर्ष</label>
                <input
                  type="text"
                  value={typeFields.calendarYear}
                  onChange={(e) => setTypeFields({ ...typeFields, calendarYear: e.target.value })}
                  placeholder="उदा. २०८२"
                  className={inputBaseClass}
                />
              </div>
              <div>
                <label className={labelBaseClass}>क्यालेन्डर ढाँचा</label>
                <select
                  value={typeFields.calendarFormat}
                  onChange={(e) => setTypeFields({ ...typeFields, calendarFormat: e.target.value })}
                  className={inputBaseClass}
                >
                  <option value="भित्ते क्यालेन्डर (Wall Calendar)">भित्ते क्यालेन्डर (६ पाता / १२ पाता)</option>
                  <option value="टेबल क्यालेन्डर (Desk Calendar)">टेबल क्यालेन्डर (स्ट्यान्ड सहित)</option>
                  <option value="पोस्टर क्यालेन्डर (Single Sheet)">सिंगल सिट पोस्टर क्यालेन्डर</option>
                  <option value="पकेट क्यालेन्डर">पकेट क्यालेन्डर (लमिनेटेड कार्ड)</option>
                </select>
              </div>
              <div>
                <label className={labelBaseClass}>ह्याङ्गर / टिन बाइन्डिङ</label>
                <input
                  type="text"
                  value={typeFields.calendarBinding || 'टिन पत्ती र डोरी'}
                  onChange={(e) => setTypeFields({ ...typeFields, calendarBinding: e.target.value })}
                  className={inputBaseClass}
                />
              </div>
            </div>
          </Card>
        )}

        {orderTypeId === 'stamp' && (
          <Card className="p-5 border border-rose-200 bg-rose-50/40 shadow-sm space-y-4 rounded-2xl">
            <h4 className="font-bold text-rose-950 text-xs uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-rose-600" />
              छाप / स्टाम्प सम्बन्धी विशेष विवरण
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="sm:col-span-2">
                <label className={labelBaseClass}>छापमा लेखिने व्यहोरा (Text)</label>
                <input
                  type="text"
                  value={typeFields.stampText}
                  onChange={(e) => setTypeFields({ ...typeFields, stampText: e.target.value })}
                  placeholder="उदा. काठमाडौं छापाखाना प्रा.लि. / प्रोप्राइटर"
                  className={inputBaseClass}
                />
              </div>
              <div>
                <label className={labelBaseClass}>छापको साइज</label>
                <input
                  type="text"
                  value={typeFields.stampSize}
                  onChange={(e) => setTypeFields({ ...typeFields, stampSize: e.target.value })}
                  placeholder="उदा. २ x १ इन्च वा गोलो ३० mm"
                  className={inputBaseClass}
                />
              </div>
            </div>
          </Card>
        )}

        {/* ========================================================================= */}
        {/* SECTION 4: PRODUCTION SPECIFICATIONS GRID (12 COLUMNS)                     */}
        {/* ========================================================================= */}
        <Card className="p-5 border border-slate-200 bg-white shadow-sm space-y-4 rounded-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Printer className="w-4 h-4 text-teal-600" />
                {t.newOrder.specificationsGrid}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                कागज, सिट साइज, ग्राम, इम्प्रेसन, प्लेट तथा मेसिनको प्राविधिक तालिका
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddRow}
              icon={<Plus className="w-3.5 h-3.5" />}
            >
              {t.newOrder.addSpecRow}
            </Button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[1100px] border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/80 text-slate-700 border-b border-slate-200 font-bold">
                  <th className="p-2.5 text-left">विवरण</th>
                  <th className="p-2.5 text-left">पेज संख्या</th>
                  <th className="p-2.5 text-left">कागज गुणस्तर</th>
                  <th className="p-2.5 text-left">फुल सिट</th>
                  <th className="p-2.5 text-left">जीएसएम</th>
                  <th className="p-2.5 text-left">कागज परिमाण</th>
                  <th className="p-2.5 text-left">छपाई साइज</th>
                  <th className="p-2.5 text-left">इम्प्रेसन</th>
                  <th className="p-2.5 text-left">प्लेट</th>
                  <th className="p-2.5 text-left">कलर</th>
                  <th className="p-2.5 text-left">कैफियत</th>
                  <th className="p-2.5 text-center w-10">कार्य</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {specRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.description}
                        onChange={(e) => handleRowChange(idx, 'description', e.target.value)}
                        className={`${tableInputClass} w-28 font-bold`}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.pageCount}
                        onChange={(e) => handleRowChange(idx, 'pageCount', e.target.value)}
                        placeholder="१-१६"
                        className={`${tableInputClass} w-20`}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.paperQuality}
                        onChange={(e) => handleRowChange(idx, 'paperQuality', e.target.value)}
                        className={`${tableInputClass} w-28`}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.fullSheetSize}
                        onChange={(e) => handleRowChange(idx, 'fullSheetSize', e.target.value)}
                        className={`${tableInputClass} w-24`}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.gsm}
                        onChange={(e) => handleRowChange(idx, 'gsm', e.target.value)}
                        className={`${tableInputClass} w-16`}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.paperQuantity}
                        onChange={(e) => handleRowChange(idx, 'paperQuantity', e.target.value)}
                        placeholder="२ रिम"
                        className={`${tableInputClass} w-20`}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.cutSize}
                        onChange={(e) => handleRowChange(idx, 'cutSize', e.target.value)}
                        placeholder="A4"
                        className={`${tableInputClass} w-20`}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.impressions}
                        onChange={(e) => handleRowChange(idx, 'impressions', e.target.value)}
                        placeholder="४०००"
                        className={`${tableInputClass} w-20`}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.plateCount}
                        onChange={(e) => handleRowChange(idx, 'plateCount', e.target.value)}
                        placeholder="४"
                        className={`${tableInputClass} w-14`}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.color}
                        onChange={(e) => handleRowChange(idx, 'color', e.target.value)}
                        className={`${tableInputClass} w-24`}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        value={row.remarks}
                        onChange={(e) => handleRowChange(idx, 'remarks', e.target.value)}
                        placeholder="कैफियत"
                        className={`${tableInputClass} w-28`}
                      />
                    </td>
                    <td className="p-2 text-center">
                      <button
                        type="button"
                        disabled={specRows.length <= 1}
                        onClick={() => handleRemoveRow(idx)}
                        className="text-slate-400 hover:text-rose-600 disabled:opacity-20 transition-colors p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* ========================================================================= */}
        {/* SECTION 5: POST-PRESS & FINISHING                                         */}
        {/* ========================================================================= */}
        <Card className="p-5 border border-slate-200 bg-white shadow-sm space-y-4 rounded-2xl">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 border-b border-slate-100 pb-3">
            <FileText className="w-4 h-4 text-teal-600" />
            {t.newOrder.postPress}
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div>
              <label className={labelBaseClass}>
                {t.newOrder.foldingForms}
              </label>
              <input
                type="text"
                value={finishingForm.foldingForms}
                onChange={(e) => setFinishingForm({ ...finishingForm, foldingForms: e.target.value })}
                placeholder="उदा. ४ फर्म"
                className={inputBaseClass}
              />
            </div>
            <div>
              <label className={labelBaseClass}>
                {t.newOrder.totalImpressions}
              </label>
              <input
                type="text"
                value={finishingForm.totalImpressions}
                onChange={(e) => setFinishingForm({ ...finishingForm, totalImpressions: e.target.value })}
                placeholder="उदा. ८,०००"
                className={inputBaseClass}
              />
            </div>
            <div>
              <label className={labelBaseClass}>
                {t.newOrder.numberingFrom}
              </label>
              <input
                type="text"
                value={finishingForm.numberingFrom}
                onChange={(e) => setFinishingForm({ ...finishingForm, numberingFrom: e.target.value })}
                placeholder="०००१"
                className={inputBaseClass}
              />
            </div>
            <div>
              <label className={labelBaseClass}>
                {t.newOrder.numberingTo}
              </label>
              <input
                type="text"
                value={finishingForm.numberingTo}
                onChange={(e) => setFinishingForm({ ...finishingForm, numberingTo: e.target.value })}
                placeholder="१०००"
                className={inputBaseClass}
              />
            </div>
            <div>
              <label className={labelBaseClass}>
                {t.newOrder.lamination}
              </label>
              <input
                type="text"
                value={finishingForm.lamination}
                onChange={(e) => setFinishingForm({ ...finishingForm, lamination: e.target.value })}
                placeholder="म्याट / ग्लस लेमिनेसन"
                className={inputBaseClass}
              />
            </div>
            <div>
              <label className={labelBaseClass}>
                {t.newOrder.binding}
              </label>
              <input
                type="text"
                value={finishingForm.binding}
                onChange={(e) => setFinishingForm({ ...finishingForm, binding: e.target.value })}
                placeholder="गम बाइन्डिङ / बक्स प्याकिङ"
                className={inputBaseClass}
              />
            </div>
            <div>
              <label className={labelBaseClass}>
                {t.newOrder.finalQuantity}
              </label>
              <input
                type="text"
                value={finishingForm.finalQuantity}
                onChange={(e) => setFinishingForm({ ...finishingForm, finalQuantity: e.target.value })}
                placeholder="१,००० थान"
                className={inputBaseClass}
              />
            </div>
            <div>
              <label className={labelBaseClass}>
                सुरु विभाग
              </label>
              <select
                value={initialDepartment}
                onChange={(e) => setInitialDepartment(e.target.value)}
                className={inputBaseClass}
              >
                <option value="design">डिजाइन शाखा (Design)</option>
                <option value="print">छपाई तथा प्रेस (Print)</option>
                <option value="post_print">फिनिसिङ तथा बाइन्डिङ (Post-Print)</option>
                <option value="delivery">डेलिभरी शाखा (Delivery)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className={labelBaseClass}>
                {t.newOrder.specialInstructions}
              </label>
              <textarea
                rows={3}
                value={finishingForm.specialInstructions}
                onChange={(e) => setFinishingForm({ ...finishingForm, specialInstructions: e.target.value })}
                placeholder="रङको गुणस्तर, प्याकिङ, डेलिभरी वा अन्य विशेष निर्देशन..."
                className={inputBaseClass}
              />
            </div>
            <div>
              <label className={labelBaseClass}>
                {t.newOrder.internalNotes}
              </label>
              <textarea
                rows={3}
                value={finishingForm.internalNotes}
                onChange={(e) => setFinishingForm({ ...finishingForm, internalNotes: e.target.value })}
                placeholder="प्रेस तथा अपरेटर टोलीका लागि आन्तरिक नोट..."
                className={inputBaseClass}
              />
            </div>
          </div>
        </Card>

        {/* Submit Button Strip */}
        <div className="flex items-center justify-end gap-3 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/orders')}
          >
            {t.common.cancel}
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={createOrderMutation.isPending}
            icon={<Save className="w-4 h-4" />}
            className="px-6 py-2.5"
          >
            {createOrderMutation.isPending ? t.newOrder.submitting : t.newOrder.submit}
          </Button>
        </div>
      </form>
    </div>
  );
};
