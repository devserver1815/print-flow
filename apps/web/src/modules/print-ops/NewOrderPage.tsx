import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Printer,
  Package,
  Check,
  FileText,
  Building2,
  Phone,
  Hash,
  ChevronDown,
  UserCheck,
  X,
} from 'lucide-react';
import { api, Customer } from '../../services/api';
import {
  OrderTemplateType,
  PrintOrderFormData,
  ProductOrderFormData,
  defaultPrintOrderFormData,
  defaultProductOrderFormData,
  PrintOrderTemplate,
  ProductOrderTemplate,
} from './order-templates';

export const NewOrderPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);

  const { data: existingOrder, isLoading: isLoadingExisting } = useQuery({
    queryKey: ['order', id],
    queryFn: () => api.getOrderById(id!),
    enabled: isEdit,
  });

  // Template Type Switcher ('print-order' or 'product-order')
  const [templateType, setTemplateType] = useState<OrderTemplateType>('print-order');

  // Order Assignment State (अर्डर तोक्नुहोस् / काम दिनुहोस्)
  const [showAssignPanel, setShowAssignPanel] = useState(false);
  const [assignedToEmployeeId, setAssignedToEmployeeId] = useState<string>('');
  const [assignedToName, setAssignedToName] = useState<string>('');

  // Queries for setup parameters, catalog items, and existing customers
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

  const { data: pageSizes = [] } = useQuery({
    queryKey: ['parameters', 'page_size'],
    queryFn: () => api.getParameters('page_size'),
  });

  const { data: orderTypes = [] } = useQuery({
    queryKey: ['order-types'],
    queryFn: api.getOrderTypes,
  });

  const { data: catalogItems = [] } = useQuery({
    queryKey: ['items', 'catalog'],
    queryFn: () => api.getItems(),
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['employees'],
    queryFn: () => api.getEmployees(),
  });

  const { data: workflowTemplates = [] } = useQuery({
    queryKey: ['workflow-templates'],
    queryFn: api.getWorkflowTemplates,
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: api.getDepartments,
  });

  // Client Selection State (Non-strict combobox dropdown)
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const customerDropdownRef = useRef<HTMLDivElement>(null);
  const [customerForm, setCustomerForm] = useState({
    companyName: '',
    contactPerson: '',
    mobile: '',
    pan: '',
    email: '',
    address: '',
  });

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (customerDropdownRef.current && !customerDropdownRef.current.contains(e.target as Node)) {
        setCustomerDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter Customer Suggestions based on companyName or contactPerson
  const filteredCustomerSuggestions = useMemo(() => {
    const q = (customerForm.companyName || '').trim().toLowerCase();
    if (!q) return customers.slice(0, 8);
    return customers
      .filter(
        (c) =>
          (c.companyName && c.companyName.toLowerCase().includes(q)) ||
          (c.contactPerson && c.contactPerson.toLowerCase().includes(q)) ||
          (c.mobile && c.mobile.includes(q)) ||
          (c.pan && c.pan.includes(q))
      )
      .slice(0, 8);
  }, [customers, customerForm.companyName]);

  const handleSelectCustomer = (cust: Customer) => {
    setSelectedCustomerId(cust.id);
    setCustomerForm({
      companyName: cust.companyName || cust.contactPerson,
      contactPerson: cust.contactPerson || '',
      mobile: cust.mobile || '',
      pan: cust.pan || '',
      email: cust.email || '',
      address: cust.address || '',
    });
    setCustomerDropdownOpen(false);
  };

  // Template Form States
  const [printFormData, setPrintFormData] = useState<PrintOrderFormData>(defaultPrintOrderFormData);
  const [productFormData, setProductFormData] = useState<ProductOrderFormData>(defaultProductOrderFormData);

  // Pre-fill form state when in edit mode
  useEffect(() => {
    if (!existingOrder) return;
    const details = existingOrder.extraProductionDetails || {};
    const isProduct =
      details.templateType === 'product-order' ||
      existingOrder.paperType === 'सामान / स्टोर आपूर्ति' ||
      existingOrder.orderNumber?.startsWith('PRD');

    setTemplateType(isProduct ? 'product-order' : 'print-order');
    setSelectedCustomerId(existingOrder.customerId || null);
    setAssignedToEmployeeId(existingOrder.assignedToEmployeeId || '');
    setAssignedToName(existingOrder.assignedToName || existingOrder.assignedToEmployee?.nameNepali || '');
    if (existingOrder.assignedToEmployeeId || existingOrder.assignedToName) {
      setShowAssignPanel(true);
    }

    const cf = details.customerForm || {};
    setCustomerForm({
      companyName: cf.companyName || existingOrder.customerName || '',
      contactPerson: cf.contactPerson || existingOrder.customer?.contactPerson || '',
      mobile: cf.mobile || existingOrder.phone || '',
      pan: cf.pan || existingOrder.customer?.pan || '',
      email: cf.email || existingOrder.customer?.email || '',
      address: cf.address || existingOrder.customer?.address || '',
    });

    if (isProduct) {
      setProductFormData({
        ...defaultProductOrderFormData,
        orderTitle: existingOrder.jobTitle || '',
        jobTitle: existingOrder.jobTitle || '',
        workflowTemplateId: existingOrder.workflowTemplateId || '',
        priority: (existingOrder.priority as 'standard' | 'rush' | 'urgent') || 'standard',
        orderDate: details.orderDate || existingOrder.deliveryDate || '',
        dueDate: existingOrder.deliveryDate || details.dueDate || '',
        deliveryAddress: details.deliveryAddress || cf.address || '',
        specialInstructions: details.specialInstructions || existingOrder.notes || '',
        rows: (existingOrder.productionItems && existingOrder.productionItems.length > 0)
          ? existingOrder.productionItems.map((item: any, idx: number) => ({
              sn: idx + 1,
              description: item.description || item.title || '',
              quantity: String(item.quantity ?? ''),
              unit: item.unit || 'थान',
              source: item.source || '',
              remarks: item.remarks || '',
            }))
          : defaultProductOrderFormData.rows,
        signatures: details.signatures || defaultProductOrderFormData.signatures,
      });
    } else {
      setPrintFormData({
        ...defaultPrintOrderFormData,
        jobTitle: existingOrder.jobTitle || '',
        workflowTemplateId: existingOrder.workflowTemplateId || '',
        priority: (existingOrder.priority as 'standard' | 'rush' | 'urgent') || 'standard',
        quantity: existingOrder.quantity || 1000,
        orderDate: details.orderDate || '',
        dueDate: existingOrder.deliveryDate || details.dueDate || '',
        measurementUnit: details.measurementUnit || defaultPrintOrderFormData.measurementUnit,
        preparedSize: details.preparedSize || defaultPrintOrderFormData.preparedSize,
        selectedMachine: details.selectedMachine || details.machine || '',
        printMaterial: details.printMaterial || defaultPrintOrderFormData.printMaterial,
        orderType: details.orderType || defaultPrintOrderFormData.orderType,
        orderNature: details.orderNature || defaultPrintOrderFormData.orderNature,
        workflow: details.workflow || defaultPrintOrderFormData.workflow,
        finishing: details.finishing || defaultPrintOrderFormData.finishing,
        signatures: details.signatures || defaultPrintOrderFormData.signatures,
        specialInstructions: details.specialInstructions || existingOrder.notes || '',
        specRows: (existingOrder.productionItems && existingOrder.productionItems.length > 0)
          ? existingOrder.productionItems.map((item: any) => ({
              description: item.description || item.title || '',
              paperQuality: item.paperQuality || item.paper || existingOrder.paperType || '',
              fullSheetSize: item.fullSheetSize || '',
              gsm: item.gsm || '',
              paperQuantity: item.paperQuantity || '',
              cutSize: item.cutSize || '',
              impressions: item.impressions || '',
              plateCount: item.plateCount || '',
              color: item.color || '',
              machineName: item.machineName || '',
              remarks: item.remarks || '',
            }))
          : defaultPrintOrderFormData.specRows,
      });
    }
  }, [existingOrder]);

  // Client display summary for vouchers
  const clientAndContactDisplay = useMemo(() => {
    const name = customerForm.companyName.trim()
      ? `${customerForm.companyName.trim()} (${customerForm.contactPerson.trim() || 'सम्पर्क'})`
      : customerForm.contactPerson.trim();
    const parts = [name];
    if (customerForm.mobile.trim()) parts.push(`फोन: ${customerForm.mobile.trim()}`);
    if (customerForm.pan.trim()) parts.push(`PAN: ${customerForm.pan.trim()}`);
    if (customerForm.address.trim()) parts.push(customerForm.address.trim());
    return parts.filter(Boolean).join(' | ');
  }, [customerForm]);

  const orderNumberPreview = useMemo(() => {
    if (isEdit && existingOrder?.orderNumber) return existingOrder.orderNumber;
    const prefix = templateType === 'print-order' ? 'JO-२०८१' : 'PRD-२०८१';
    return `${prefix}-${Math.floor(100 + Math.random() * 900)}`;
  }, [templateType, isEdit, existingOrder]);

  const createOrderMutation = useMutation({
    mutationFn: api.createOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['drafted-lists'] });
      alert('नयाँ अर्डर सफलतापूर्वक दर्ता भयो!');
      navigate('/orders');
    },
    onError: (err: any) => {
      alert(err.message || 'अर्डर दर्ता गर्न सकिएन');
    },
  });

  const updateOrderMutation = useMutation({
    mutationFn: (payload: Partial<any>) => api.updateOrder(id!, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      queryClient.invalidateQueries({ queryKey: ['order-activities', id] });
      alert('अर्डर विवरण सफलतापूर्वक अध्यावधिक गरियो!');
      navigate(`/orders/${id}`);
    },
    onError: (err: any) => {
      alert(err.message || 'अर्डर अध्यावधिक गर्न सकिएन');
    },
  });

  const assignNowMutation = useMutation({
    mutationFn: () =>
      api.assignOrder(id!, {
        employeeId: assignedToEmployeeId || undefined,
        assignedToName: assignedToName || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      alert('जिम्मेवार व्यक्ति सफलतापूर्वक तोकियो!');
    },
    onError: (err: any) => {
      alert(err.message || 'जिम्मेवारी तोक्न सकिएन');
    },
  });

  // Unique machine owners from setup_parameters (group: machine)
  const machineOwners = useMemo(() => {
    const map = new Map<string, { ownerName: string; ownerId?: string; machineTitle: string }>();
    for (const m of machines) {
      const ownerName = m.detail?.ownerName?.trim();
      if (ownerName && !map.has(ownerName)) {
        map.set(ownerName, {
          ownerName,
          ownerId: m.detail?.ownerId || undefined,
          machineTitle: m.title,
        });
      }
    }
    return Array.from(map.values());
  }, [machines]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const rawCustomerName = (customerForm.companyName || customerForm.contactPerson).trim();
    const customerId = selectedCustomerId || undefined;
    const customerName = rawCustomerName || 'अज्ञात ग्राहक';

    const customerPayload = {
      companyName: customerForm.companyName.trim(),
      contactPerson: customerForm.contactPerson.trim(),
      mobile: customerForm.mobile.trim(),
      pan: customerForm.pan.trim(),
      email: customerForm.email.trim(),
      address: customerForm.address.trim(),
    };

    if (templateType === 'print-order') {
      if (printFormData.finishing.requiresNumbering) {
        const digits = (value: string) => value.replace(/[०-९]/g, digit => String('०१२३४५६७८९'.indexOf(digit)));
        const from = digits(printFormData.finishing.numberingFrom || '');
        const to = digits(printFormData.finishing.numberingTo || '');
        if (!/^\d+$/.test(from) || !/^\d+$/.test(to) || BigInt(from) > BigInt(to)) {
          alert('नम्बरिङ सुरु र अन्त्य सही क्रममा राख्नुहोस्।');
          return;
        }
      }
      if (!printFormData.jobTitle.trim()) {
        alert('कृपया काम वा प्रोजेक्टको नाम/शीर्षक अनिवार्य राख्नुहोस्।');
        return;
      }
      if (!printFormData.quantity || printFormData.quantity < 1) {
        alert('कृपया कम्तीमा १ को अर्डर संख्या राख्नुहोस्।');
        return;
      }

      const activeRows = printFormData.specRows.filter((r) =>
        Object.values(r).some((val) => typeof val === 'string' && val.trim().length > 0)
      );

      const selectedPrintTemplate = workflowTemplates.find((t) => t.id === printFormData.workflowTemplateId);
      const printFirstStep = selectedPrintTemplate?.steps && [...selectedPrintTemplate.steps].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))[0];
      const initialDept = printFirstStep
        ? printFirstStep.department?.code || departments.find((d) => d.id === printFirstStep.departmentId)?.code || 'design'
        : 'design';

      const printPayload = {
        customerId,
        customerName,
        phone: customerForm.mobile || '',
        assignedToEmployeeId: assignedToEmployeeId || undefined,
        assignedToName: assignedToName || undefined,
        jobTitle: printFormData.jobTitle.trim(),
        paperType: printFormData.specRows[0]?.paperQuality || 'आर्ट पेपर',
        quantity: Number(printFormData.quantity || 1),
        ...(!isEdit ? { stage: 'नयाँ' as const, currentDepartmentCode: initialDept } : {}),
        workflowTemplateId: printFormData.workflowTemplateId || undefined,
        priority: printFormData.priority,
        deliveryDate: printFormData.dueDate,
        productionItems: activeRows,
        extraProductionDetails: {
          customerForm: customerPayload,
          templateType: 'print-order',
          orderDate: printFormData.orderDate,
          dueDate: printFormData.dueDate,
          measurementUnit: printFormData.measurementUnit,
          preparedSize: printFormData.preparedSize,
          selectedMachine: printFormData.selectedMachine,
          printMaterial: printFormData.printMaterial,
          orderType: printFormData.orderType,
          orderNature: printFormData.orderNature,
          workflow: printFormData.workflow,
          finishing: printFormData.finishing,
          signatures: printFormData.signatures,
        },
        notes: printFormData.specialInstructions || '',
      };

      if (isEdit) {
        updateOrderMutation.mutate(printPayload);
      } else {
        createOrderMutation.mutate(printPayload);
      }
    } else {
      // PRODUCT ORDER SUBMISSION
      const rawTitle = (productFormData.orderTitle || productFormData.jobTitle || '').trim();
      if (!rawTitle) {
        alert('कृपया सामान अर्डरको प्रयोजन वा शीर्षक अनिवार्य राख्नुहोस्।');
        return;
      }

      const activeProductRows = productFormData.rows.filter(
        (r) => r.description.trim().length > 0 || r.quantity.trim().length > 0
      );

      if (activeProductRows.length === 0) {
        alert('कृपया कम्तीमा एउटा सामानको विवरण भर्नुहोस्।');
        return;
      }

      const selectedProductTemplate = workflowTemplates.find((t) => t.id === productFormData.workflowTemplateId);
      const productFirstStep = selectedProductTemplate?.steps && [...selectedProductTemplate.steps].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))[0];
      const initialDept = productFirstStep
        ? productFirstStep.department?.code || departments.find((d) => d.id === productFirstStep.departmentId)?.code || 'store'
        : 'store';

      const productPayload = {
        customerId,
        customerName,
        phone: customerForm.mobile || '',
        assignedToEmployeeId: assignedToEmployeeId || undefined,
        assignedToName: assignedToName || undefined,
        jobTitle: rawTitle,
        paperType: 'सामान / स्टोर आपूर्ति',
        quantity: activeProductRows.length,
        ...(!isEdit ? { stage: 'नयाँ' as const, currentDepartmentCode: initialDept } : {}),
        workflowTemplateId: productFormData.workflowTemplateId || undefined,
        priority: productFormData.priority,
        deliveryDate: productFormData.dueDate,
        productionItems: activeProductRows.map(row => ({ ...row, description: row.description.trim(), itemId: catalogItems.find(item => item.isActive && item.title.trim().toLowerCase() === row.description.trim().toLowerCase())?.id })),
        extraProductionDetails: {
          customerForm: customerPayload,
          templateType: 'product-order',
          orderDate: productFormData.orderDate,
          dueDate: productFormData.dueDate,
          deliveryAddress: productFormData.deliveryAddress || customerForm.address || '',
          specialInstructions: productFormData.specialInstructions,
          signatures: productFormData.signatures,
        },
        notes: productFormData.specialInstructions || '',
      };

      if (isEdit) {
        updateOrderMutation.mutate(productPayload);
      } else {
        createOrderMutation.mutate(productPayload);
      }
    }
  };

  if (isEdit && isLoadingExisting) {
    return <div className="p-8 text-sm text-stone-500">अर्डर विवरण लोड हुँदैछ...</div>;
  }

  return (
    <div className="space-y-4 w-full pb-14">
      {/* --------------------------------------------------------------------- */}
      {/* 1. TOP HEADER & NAVIGATION (No container, just divider below)         */}
      {/* --------------------------------------------------------------------- */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-stone-300">
        <div>
          <Link
            to={isEdit ? `/orders/${id}` : '/orders'}
            className="inline-flex items-center gap-1 text-xs font-bold text-stone-700 hover:text-stone-950 hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isEdit ? 'अर्डर विवरणमा फर्कनुहोस्' : 'अर्डर सूचीमा फर्कनुहोस्'}</span>
          </Link>
          <h1 className="text-xl font-black text-stone-900 tracking-tight flex items-center gap-2">
            {isEdit
              ? `जब अर्डर सम्पादन (${existingOrder?.orderNumber || ''})`
              : 'नयाँ अर्डर दर्ता (New Order)'}
          </h1>
        </div>

        {/* Dynamic Template Switcher Toggle */}
        <div className="inline-flex p-0.5 bg-stone-100 border border-stone-400 rounded-none">
          <button
            type="button"
            onClick={() => setTemplateType('print-order')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition-all rounded-none ${
              templateType === 'print-order'
                ? 'bg-stone-950 text-white shadow-xs'
                : 'text-stone-700 hover:text-stone-950 hover:bg-stone-200/60'
            }`}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>छपाई अर्डर (Print Order)</span>
          </button>

          <button
            type="button"
            onClick={() => setTemplateType('product-order')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition-all rounded-none ${
              templateType === 'product-order'
                ? 'bg-stone-950 text-white shadow-xs'
                : 'text-stone-700 hover:text-stone-950 hover:bg-stone-200/60'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>सामान अर्डर (Product Order)</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAssignPanel((prev) => !prev)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition-all rounded-none border-l border-stone-300 ${
              showAssignPanel || assignedToEmployeeId || assignedToName
                ? 'bg-teal-700 text-white shadow-xs'
                : 'text-stone-700 hover:text-stone-950 hover:bg-stone-200/60'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>
              अर्डर तोक्नुहोस् (Order Assign To)
              {assignedToName ? `: ${assignedToName}` : ''}
            </span>
          </button>
        </div>
      </div>

      {/* Inline Order Assignment Panel (काम दिनुहोस् / Order Assign To) */}
      {showAssignPanel && (
        <div className="p-3.5 border border-teal-300 bg-teal-50/60 shadow-2xs rounded-none flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3 flex-1 min-w-[260px]">
            <div className="min-w-[220px] flex-1 max-w-xs">
              <label className="block text-[11px] font-bold text-stone-800 mb-1">
                कर्मचारी छान्नुहोस् (Employee)
              </label>
              <select
                value={assignedToEmployeeId}
                onChange={(e) => {
                  const empId = e.target.value;
                  const emp = employees.find((item) => item.id === empId);
                  setAssignedToEmployeeId(empId);
                  setAssignedToName(emp ? emp.nameNepali : '');
                }}
                className="w-full text-xs px-2.5 py-1.5 bg-white border border-stone-300 font-semibold text-stone-900 focus:outline-none focus:border-stone-900 rounded-none"
              >
                <option value="">-- कर्मचारी छान्नुहोस् --</option>
                {employees.filter((emp) => emp.isActive).map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.nameNepali} ({emp.designationNepali || emp.role})
                  </option>
                ))}
              </select>
            </div>

            {machineOwners.length > 0 && (
              <div className="min-w-[220px] flex-1 max-w-xs">
                <label className="block text-[11px] font-bold text-stone-800 mb-1">
                  वा मेसिन धनी छान्नुहोस् (Machine Owner)
                </label>
                <select
                  value={machineOwners.some((o) => o.ownerName === assignedToName) ? assignedToName : ''}
                  onChange={(e) => {
                    const ownerName = e.target.value;
                    const owner = machineOwners.find((o) => o.ownerName === ownerName);
                    setAssignedToEmployeeId(owner?.ownerId || '');
                    setAssignedToName(ownerName);
                  }}
                  className="w-full text-xs px-2.5 py-1.5 bg-white border border-stone-300 font-semibold text-stone-900 focus:outline-none focus:border-stone-900 rounded-none"
                >
                  <option value="">-- मेसिन धनी छान्नुहोस् --</option>
                  {machineOwners.map((o) => (
                    <option key={o.ownerName} value={o.ownerName}>
                      {o.ownerName} ({o.machineTitle})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-2">
              {isEdit && (
                <button
                  type="button"
                  disabled={(!assignedToEmployeeId && !assignedToName) || assignNowMutation.isPending}
                  onClick={() => assignNowMutation.mutate()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-none disabled:opacity-50"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>{assignNowMutation.isPending ? 'तोकिँदैछ...' : 'काम दिनुहोस् (Assign Work)'}</span>
                </button>
              )}
              {(assignedToEmployeeId || assignedToName) && (
                <button
                  type="button"
                  onClick={() => {
                    setAssignedToEmployeeId('');
                    setAssignedToName('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 text-xs font-semibold rounded-none"
                >
                  <X className="w-3 h-3" />
                  <span>हटाउनुहोस्</span>
                </button>
              )}
            </div>
          </div>

          <div className="text-[11px] font-semibold text-teal-900">
            {assignedToName
              ? `तोकिएको: ${assignedToName}`
              : 'जिम्मेवार व्यक्ति चयन गरी अर्डर दर्ता गर्नुहोस्'}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* --------------------------------------------------------------------- */}
        {/* 2. CUSTOMER LOOKUP & DETAILS BAR (Non-strict Combobox)                */}
        {/* --------------------------------------------------------------------- */}
        <div className="p-4 border border-stone-300 bg-white shadow-xs space-y-3 rounded-none relative z-30 overflow-visible">
          <div className="flex items-center justify-between border-b border-stone-200 pb-2.5">
            <h3 className="font-bold text-stone-900 text-xs flex items-center gap-2 uppercase tracking-wide">
              <FileText className="w-4 h-4 text-stone-700" />
              ग्राहक तथा सम्पर्क विवरण (Customer Requisitioner)
            </h3>
            {selectedCustomerId ? (
              <div className="flex items-center gap-2">
                <span className="text-[10px] bg-teal-50 text-teal-800 border border-teal-200 px-2 py-0.5 font-bold flex items-center gap-1">
                  <Check className="w-3 h-3 text-teal-600" />
                  दर्ता ग्राहक
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCustomerId(null);
                    setCustomerForm({
                      companyName: '',
                      contactPerson: '',
                      mobile: '',
                      pan: '',
                      email: '',
                      address: '',
                    });
                  }}
                  className="text-xs font-bold text-rose-700 hover:underline"
                >
                  हटाउनुहोस्
                </button>
              </div>
            ) : customerForm.companyName.trim() || customerForm.contactPerson.trim() ? (
              <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 font-bold">
                ✎ नयाँ / अदर्ता ग्राहक (अर्डरसँगै सुरक्षित हुनेछ)
              </span>
            ) : null}
          </div>

          {/* Customer Form Fields with Non-Strict Dropdown on Company / Customer Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 pt-1">
            <div className="relative" ref={customerDropdownRef}>
              <label className="block text-[10px] font-bold text-stone-700 mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Building2 className="w-3 h-3" />
                  कम्पनी वा ग्राहकको नाम (ऐच्छिक):
                </span>
                <span className="text-[9px] text-stone-400 font-normal">सुझाव वा नयाँ</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={customerForm.companyName}
                  onChange={(e) => {
                    setCustomerForm({ ...customerForm, companyName: e.target.value });
                    setSelectedCustomerId(null);
                    setCustomerDropdownOpen(true);
                  }}
                  onFocus={() => setCustomerDropdownOpen(true)}
                  placeholder="उदा. एभरेष्ट पब्लिकेसन वा राम शर्मा"
                  className="w-full text-xs px-2.5 py-1.5 pr-7 bg-stone-50 border border-stone-300 font-semibold text-stone-900 focus:outline-none focus:bg-white focus:border-stone-900 rounded-none"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setCustomerDropdownOpen(!customerDropdownOpen)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-900 p-1 cursor-pointer"
                  title="ग्राहक सुझाव सूची हेर्नुहोस्"
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${
                      customerDropdownOpen ? 'rotate-180 text-stone-900 font-bold' : ''
                    }`}
                  />
                </button>
              </div>

              {/* Non-strict Suggestions Dropdown */}
              {customerDropdownOpen && (
                <div className="absolute left-0 top-full mt-1 w-full min-w-[320px] sm:min-w-[420px] max-h-60 overflow-y-auto bg-white border border-stone-900 shadow-2xl z-50 divide-y divide-stone-100 rounded-none">
                  <div className="bg-stone-100 px-2.5 py-1.5 text-[10px] font-bold text-stone-600 uppercase tracking-wider flex justify-between border-b border-stone-200">
                    <span>दर्ता ग्राहक सुझाव (Customer Suggestions)</span>
                    <span className="text-[9px] text-stone-400 font-normal">वा नयाँ टाइप गर्नुहोस्</span>
                  </div>
                  {filteredCustomerSuggestions.map((cust) => (
                    <button
                      key={cust.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectCustomer(cust);
                      }}
                      className="w-full px-3 py-2 text-left text-xs hover:bg-amber-50 flex items-center justify-between group transition-colors cursor-pointer"
                    >
                      <div>
                        <p className="font-bold text-stone-900 group-hover:text-stone-950">
                          {cust.companyName || cust.contactPerson}
                        </p>
                        <p className="text-[10px] text-stone-500">
                          सम्पर्क: {cust.contactPerson} {cust.mobile ? `| फोन: ${cust.mobile}` : ''} {cust.pan ? `| PAN: ${cust.pan}` : ''}
                        </p>
                      </div>
                      <span className="text-[9px] bg-stone-100 group-hover:bg-amber-100 px-1.5 py-0.5 font-bold text-stone-700 border border-stone-300">
                        छान्नुहोस्
                      </span>
                    </button>
                  ))}
                  {filteredCustomerSuggestions.length === 0 && (
                    <div className="p-2.5 text-center text-[10px] text-stone-500 italic">
                      कुनै दर्ता ग्राहक भेटिएन। टाइप गरिएको नाम नयाँ/ड्राफ्टको रूपमा दर्ता हुनेछ।
                    </div>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-bold text-stone-700 mb-1">
                सम्पर्क व्यक्ति:
              </label>
              <input
                type="text"
                value={customerForm.contactPerson}
                onChange={(e) => setCustomerForm({ ...customerForm, contactPerson: e.target.value })}
                placeholder="उदा. सन्तोष शर्मा"
                className="w-full text-xs px-2.5 py-1.5 bg-stone-50 border border-stone-300 font-semibold text-stone-900 focus:outline-none focus:bg-white focus:border-stone-900 rounded-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-stone-700 mb-1 flex items-center gap-1">
                <Phone className="w-3 h-3" />
                मोबाइल / फोन:
              </label>
              <input
                type="text"
                value={customerForm.mobile}
                onChange={(e) => setCustomerForm({ ...customerForm, mobile: e.target.value })}
                placeholder="९८४१२३४५६७"
                className="w-full text-xs px-2.5 py-1.5 bg-stone-50 border border-stone-300 font-semibold text-stone-900 focus:outline-none focus:bg-white focus:border-stone-900 rounded-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-stone-700 mb-1 flex items-center gap-1">
                <Hash className="w-3 h-3" />
                PAN / भ्याट / ठेगाना:
              </label>
              <input
                type="text"
                value={customerForm.pan}
                onChange={(e) => setCustomerForm({ ...customerForm, pan: e.target.value })}
                placeholder="PAN: ६०१२३४५६७ वा ठेगाना"
                className="w-full text-xs px-2.5 py-1.5 bg-stone-50 border border-stone-300 font-semibold text-stone-900 focus:outline-none focus:bg-white focus:border-stone-900 rounded-none"
              />
            </div>
          </div>
        </div>

        {/* --------------------------------------------------------------------- */}
        {/* 3. DYNAMIC ORDER TEMPLATE (PRINT ORDER OR PRODUCT ORDER)              */}
        {/* --------------------------------------------------------------------- */}
        {templateType === 'print-order' ? (
          <PrintOrderTemplate
            formData={printFormData}
            setFormData={setPrintFormData}
            machines={machines}
            units={units}
            orderTypes={orderTypes}
            clientAndContactDisplay={clientAndContactDisplay}
            orderNumberPreview={orderNumberPreview}
            customers={customers}
            employees={employees}
            pageSizes={pageSizes}
            workflowTemplates={workflowTemplates}
            departments={departments}
          />
        ) : (
          <ProductOrderTemplate
            formData={productFormData}
            setFormData={setProductFormData}
            catalogItems={catalogItems}
            clientAndContactDisplay={clientAndContactDisplay}
            orderNumberPreview={orderNumberPreview}
            customers={customers}
            employees={employees}
            units={units}
            workflowTemplates={workflowTemplates}
            departments={departments}
          />
        )}

        {/* --------------------------------------------------------------------- */}
        {/* 4. BOTTOM ACTION STRIP                                                */}
        {/* --------------------------------------------------------------------- */}
        <div className="flex items-center justify-between gap-3 bg-white p-3 border border-stone-300 rounded-none shadow-xs">
          <span className="text-[11px] text-stone-600 font-medium">
            ढाँचा:{' '}
            <b className="text-stone-950 font-bold">
              {templateType === 'print-order' ? 'छपाई अर्डर (Print Order Voucher)' : 'सामान अर्डर (Product Order Voucher)'}
            </b>
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAssignPanel((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-teal-600 text-teal-800 bg-teal-50 hover:bg-teal-100 text-xs font-bold rounded-none transition-colors"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>काम दिनुहोस् (Assign Work)</span>
            </button>

            <button
              type="button"
              onClick={() => navigate(isEdit ? `/orders/${id}` : '/orders')}
              className="px-4 py-2 border border-stone-400 text-stone-700 hover:bg-stone-100 text-xs font-bold rounded-none transition-colors"
            >
              रद्द गर्नुहोस्
            </button>

            <button
              type="submit"
              disabled={createOrderMutation.isPending || updateOrderMutation.isPending}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-stone-950 text-white hover:bg-stone-800 text-xs font-bold rounded-none shadow-xs disabled:opacity-50 transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {isEdit
                  ? (updateOrderMutation.isPending ? 'सुरक्षित गर्दै...' : 'परिवर्तन सुरक्षित गर्नुहोस्')
                  : (createOrderMutation.isPending ? 'दर्ता हुँदैछ...' : 'अर्डर दर्ता गर्नुहोस्')}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
