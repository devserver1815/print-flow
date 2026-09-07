import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Printer,
  Users,
  Building2,
  Ruler,
  Plus,
  Search,
  ShieldAlert,
  Loader2,
  Phone,
  Mail,
  MapPin,
  Package,
  Scissors,
  Tag,
  Barcode,
  Trash2,
  CheckCircle2,
  XCircle,
  Hash,
} from 'lucide-react';
import {
  api,
  SetupParameter,
  Item,
  Customer,
  Employee,
  getActiveRole,
  UserRole,
} from '../../services/api';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { Badge } from '../../components/Badge';
import { ShieldCheck, Save, RefreshCw, CheckSquare, Square } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { t, formatNepaliCurrency, toNepaliDigits } from '../../locales/i18n';

type SetupTab = 'items' | 'finishing' | 'machines' | 'units' | 'clients' | 'staff' | 'permissions';

export const SetupPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<SetupTab>('items');
  const queryClient = useQueryClient();
  const currentRole = getActiveRole();
  const isAdmin = currentRole === 'admin';
  // =================================================================
  // 5. Role-Based Permissions Management (अनुमति व्यवस्थापन)
  // =================================================================
  const { data: permMatrix, isLoading: loadingPerms } = useQuery({
    queryKey: ['role-permissions'],
    queryFn: api.getRolePermissions,
  });

  const [localPerms, setLocalPerms] = useState<Record<string, string[]>>({});
  const [hasPermChanges, setHasPermChanges] = useState(false);

  // Sync loaded permissions matrix to local editable state
  React.useEffect(() => {
    if (permMatrix?.roles) {
      const state: Record<string, string[]> = {};
      permMatrix.roles.forEach((r) => {
        state[r.key] = [...r.permissions];
      });
      setLocalPerms(state);
      setHasPermChanges(false);
    }
  }, [permMatrix]);

  const togglePermission = (roleKey: string, permKey: string) => {
    if (roleKey === 'admin') return; // Admin permissions cannot be modified
    setLocalPerms((prev) => {
      const current = prev[roleKey] || [];
      const updated = current.includes(permKey)
        ? current.filter((k) => k !== permKey)
        : [...current, permKey];
      return { ...prev, [roleKey]: updated };
    });
    setHasPermChanges(true);
  };

  const savePermissionsMutation = useMutation({
    mutationFn: async () => {
      const promises = Object.entries(localPerms).map(([role, perms]) => {
        if (role === 'admin') return Promise.resolve();
        return api.updateRolePermissions(role, perms);
      });
      return Promise.all(promises);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['role-permissions'] });
      setHasPermChanges(false);
      alert('भूमिकाका अनुमतिहरू सफलतापूर्वक सुरक्षित भए!');
    },
  });

  const resetPermissionsMutation = useMutation({
    mutationFn: api.resetRolePermissions,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['role-permissions'] });
      alert('सबै अनुमतिहरू डिफल्टमा रिसेट गरिए!');
    },
  });


  // =================================================================
  // 1. Items Management (वस्तु तथा सामग्री: SKU, ACCOUNT_CODE, Title, Detail)
  // =================================================================
  const [itemSearch, setItemSearch] = useState('');
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [itemCategoryFilter, setItemCategoryFilter] = useState('all');
  const [itemForm, setItemForm] = useState({
    sku: '',
    accCode: '4010-PRINT-REV',
    title: '',
    category: 'paper',
    unitPrice: 0,
    detail: '',
  });

  const { data: items = [], isLoading: loadingItems } = useQuery({
    queryKey: ['items', itemSearch],
    queryFn: () => api.getItems(itemSearch),
  });

  const createItemMutation = useMutation({
    mutationFn: api.createItem,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
      setIsItemModalOpen(false);
      setItemForm({
        sku: '',
        accCode: '4010-PRINT-REV',
        title: '',
        category: 'paper',
        unitPrice: 0,
        detail: '',
      });
    },
  });

  const toggleItemMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.updateItem(id, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: (id: string) => api.deleteItem(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
    },
  });

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemForm.title.trim()) return;
    createItemMutation.mutate({
      sku: itemForm.sku.trim() || undefined,
      accCode: itemForm.accCode.trim(),
      title: itemForm.title.trim(),
      category: itemForm.category,
      unitPrice: Number(itemForm.unitPrice || 0),
      detail: itemForm.detail.trim() || undefined,
      isActive: true,
    });
  };

  const filteredItems = items.filter((item) => {
    if (itemCategoryFilter === 'all') return true;
    return item.category === itemCategoryFilter;
  });

  // =================================================================
  // 2. Finishing Processes (फिनिसिङ तथा पोस्ट-प्रेस प्रक्रियाहरू)
  // =================================================================
  const [isFinishingModalOpen, setIsFinishingModalOpen] = useState(false);
  const [finishingForm, setFinishingForm] = useState({
    title: '',
    slug: '',
    uniqueIdentifier: '',
    orderby: 10,
  });

  const { data: finishings = [], isLoading: loadingFinishings } = useQuery({
    queryKey: ['parameters', 'finishing'],
    queryFn: () => api.getParameters('finishing'),
  });

  const createFinishingMutation = useMutation({
    mutationFn: (data: Partial<SetupParameter>) =>
      api.createParameter({ ...data, group: 'finishing' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parameters', 'finishing'] });
      setIsFinishingModalOpen(false);
      setFinishingForm({
        title: '',
        slug: '',
        uniqueIdentifier: '',
        orderby: 10,
      });
    },
  });

  const toggleFinishingMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.updateParameter(id, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parameters', 'finishing'] });
    },
  });

  const deleteFinishingMutation = useMutation({
    mutationFn: (id: string) => api.deleteParameter(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parameters', 'finishing'] });
    },
  });

  const handleCreateFinishing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!finishingForm.title.trim()) return;
    const slug =
      finishingForm.slug.trim() ||
      finishingForm.title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-zA-Z0-9\-_]/g, '') ||
      `fin-${Date.now()}`;
    const uniqueIdentifier =
      finishingForm.uniqueIdentifier.trim() || `fin_${slug.replace(/-/g, '_')}`;

    createFinishingMutation.mutate({
      title: finishingForm.title.trim(),
      slug,
      uniqueIdentifier,
      orderby: Number(finishingForm.orderby || 10),
      isActive: true,
    });
  };

  // =================================================================
  // 3. Production Machines (मेशिन प्रविष्टि - setup_parameters group: machine)
  // =================================================================
  const [isMachineModalOpen, setIsMachineModalOpen] = useState(false);
  const [machineForm, setMachineForm] = useState({
    title: '',
    slug: '',
    uniqueIdentifier: '',
    model: '',
    orderby: 10,
  });

  const { data: machines = [], isLoading: loadingMachines } = useQuery({
    queryKey: ['parameters', 'machine'],
    queryFn: () => api.getParameters('machine'),
  });

  const createMachineMutation = useMutation({
    mutationFn: (data: Partial<SetupParameter>) =>
      api.createParameter({ ...data, group: 'machine' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parameters', 'machine'] });
      setIsMachineModalOpen(false);
      setMachineForm({ title: '', slug: '', uniqueIdentifier: '', model: '', orderby: 10 });
    },
  });

  const toggleMachineMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.updateParameter(id, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parameters', 'machine'] });
    },
  });

  const handleCreateMachine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!machineForm.title.trim()) return;
    const slug =
      machineForm.slug.trim() ||
      (machineForm.model || machineForm.title)
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-zA-Z0-9\-_]/g, '') ||
      `mach-${Date.now()}`;
    const uniqueIdentifier =
      machineForm.uniqueIdentifier.trim() || `mach_${slug.replace(/-/g, '_')}`;

    createMachineMutation.mutate({
      title: machineForm.title.trim(),
      slug,
      uniqueIdentifier,
      orderby: Number(machineForm.orderby || 10),
      detail: { model: machineForm.model.trim() },
      isActive: true,
    });
  };

  // =================================================================
  // 4. Measurement Units (मापन एकाइहरू - setup_parameters group: measurement_unit)
  // =================================================================
  const [unitForm, setUnitForm] = useState({
    title: '',
    slug: '',
    uniqueIdentifier: '',
    orderby: 10,
  });

  const { data: units = [], isLoading: loadingUnits } = useQuery({
    queryKey: ['parameters', 'measurement_unit'],
    queryFn: () => api.getParameters('measurement_unit'),
  });

  const createUnitMutation = useMutation({
    mutationFn: (data: Partial<SetupParameter>) =>
      api.createParameter({ ...data, group: 'measurement_unit' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parameters', 'measurement_unit'] });
      setUnitForm({ title: '', slug: '', uniqueIdentifier: '', orderby: 10 });
    },
  });

  const toggleUnitMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.updateParameter(id, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parameters', 'measurement_unit'] });
    },
  });

  const handleCreateUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitForm.title.trim() || !unitForm.slug.trim()) return;
    const slug = unitForm.slug.trim();
    const uniqueIdentifier =
      unitForm.uniqueIdentifier.trim() || `unit_${slug.toLowerCase().replace(/[^a-zA-Z0-9]/g, '_')}`;

    createUnitMutation.mutate({
      title: unitForm.title.trim(),
      slug,
      uniqueIdentifier,
      orderby: Number(unitForm.orderby || 10),
      isActive: true,
    });
  };

  // =================================================================
  // 5. Clients / Customers State & Queries
  // =================================================================
  const [clientSearch, setClientSearch] = useState('');
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [clientForm, setClientForm] = useState({
    companyName: '',
    contactPerson: '',
    pan: '',
    mobile: '',
    email: '',
    address: '',
  });

  const { data: customers = [], isLoading: loadingCustomers } = useQuery({
    queryKey: ['customers', clientSearch],
    queryFn: () => api.getCustomers(clientSearch),
  });

  const createCustomerMutation = useMutation({
    mutationFn: api.createCustomer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      setIsClientModalOpen(false);
      setClientForm({
        companyName: '',
        contactPerson: '',
        pan: '',
        mobile: '',
        email: '',
        address: '',
      });
    },
  });

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientForm.contactPerson.trim()) return;
    createCustomerMutation.mutate({
      companyName: clientForm.companyName.trim() || undefined,
      contactPerson: clientForm.contactPerson.trim(),
      pan: clientForm.pan.trim() || undefined,
      mobile: clientForm.mobile.trim() || undefined,
      email: clientForm.email.trim() || undefined,
      address: clientForm.address.trim() || undefined,
    });
  };

  // =================================================================
  // 6. Staff / Employees (RBAC) State & Queries
  // =================================================================
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [staffForm, setStaffForm] = useState({
    username: '',
    nameNepali: '',
    phone: '',
    email: '',
    departmentId: '',
    designationNepali: '',
    role: 'design' as UserRole,
    monthlyBaseSalary: 30000,
  });

  const { data: employees = [], isLoading: loadingStaff } = useQuery({
    queryKey: ['employees'],
    queryFn: api.getEmployees,
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: api.getDepartments,
  });

  const createStaffMutation = useMutation({
    mutationFn: api.createEmployee,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      setIsStaffModalOpen(false);
      setStaffForm({
        username: '',
        nameNepali: '',
        phone: '',
        email: '',
        departmentId: '',
        designationNepali: '',
        role: 'design',
        monthlyBaseSalary: 30000,
      });
    },
  });

  const handleCreateStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.nameNepali.trim()) return;
    createStaffMutation.mutate({
      username: staffForm.username.trim().toLowerCase() || undefined,
      nameNepali: staffForm.nameNepali.trim(),
      phone: staffForm.phone.trim(),
      email: staffForm.email.trim() || undefined,
      departmentId: staffForm.departmentId || undefined,
      designationNepali: staffForm.designationNepali.trim() || 'कर्मचारी',
      role: staffForm.role,
      monthlyBaseSalary: Number(staffForm.monthlyBaseSalary || 25000),
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.setup.title}
        subtitle={t.setup.subtitle}
      />

      {/* Non-Admin Informational Banner */}
      {!isAdmin && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-center gap-3 text-amber-800  text-sm">
          <ShieldAlert className="w-5 h-5 shrink-0 text-amber-500" />
          <p>
            <strong>सूचना:</strong> तपाईं <strong>{currentRole}</strong> भूमिकामा हुनुहुन्छ। सेटअप प्रविष्टिहरू,
            वस्तु दर्ता, मेसिन परिमार्जन तथा कर्मचारी दर्ता गर्न <strong>प्रशासक (admin)</strong> भूमिका आवश्यक पर्दछ।
          </p>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="flex border-b border-slate-200  space-x-2 overflow-x-auto pb-px">
        {/* Tab: Items */}
        <button
          onClick={() => setActiveTab('items')}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-t-xl transition-all border-b-2 whitespace-nowrap ${
            activeTab === 'items'
              ? 'border-teal-600 text-teal-700  bg-white  shadow-sm'
              : 'border-transparent text-slate-500 hover:text-slate-700 '
          }`}
        >
          <Package className="w-4 h-4" />
          <span>{t.setup.tabs.items}</span>
          <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-slate-100  text-slate-600 ">
            {items.length}
          </span>
        </button>

        {/* Tab: Finishing */}
        <button
          onClick={() => setActiveTab('finishing')}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-t-xl transition-all border-b-2 whitespace-nowrap ${
            activeTab === 'finishing'
              ? 'border-teal-600 text-teal-700  bg-white  shadow-sm'
              : 'border-transparent text-slate-500 hover:text-slate-700 '
          }`}
        >
          <Scissors className="w-4 h-4" />
          <span>{t.setup.tabs.finishing}</span>
          <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-slate-100  text-slate-600 ">
            {finishings.length}
          </span>
        </button>

        {/* Tab: Machines */}
        <button
          onClick={() => setActiveTab('machines')}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-t-xl transition-all border-b-2 whitespace-nowrap ${
            activeTab === 'machines'
              ? 'border-teal-600 text-teal-700  bg-white  shadow-sm'
              : 'border-transparent text-slate-500 hover:text-slate-700 '
          }`}
        >
          <Printer className="w-4 h-4" />
          <span>{t.setup.tabs.machines}</span>
          <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-slate-100  text-slate-600 ">
            {machines.length}
          </span>
        </button>

        {/* Tab: Units */}
        <button
          onClick={() => setActiveTab('units')}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-t-xl transition-all border-b-2 whitespace-nowrap ${
            activeTab === 'units'
              ? 'border-teal-600 text-teal-700  bg-white  shadow-sm'
              : 'border-transparent text-slate-500 hover:text-slate-700 '
          }`}
        >
          <Ruler className="w-4 h-4" />
          <span>{t.setup.tabs.units}</span>
          <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-slate-100  text-slate-600 ">
            {units.length}
          </span>
        </button>

        {/* Tab: Clients */}
        <button
          onClick={() => setActiveTab('clients')}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-t-xl transition-all border-b-2 whitespace-nowrap ${
            activeTab === 'clients'
              ? 'border-teal-600 text-teal-700  bg-white  shadow-sm'
              : 'border-transparent text-slate-500 hover:text-slate-700 '
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>{t.setup.tabs.clients}</span>
          <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-slate-100  text-slate-600 ">
            {customers.length}
          </span>
        </button>

        
        {/* Tab: Permissions (भूमिका तथा अनुमति) */}
        {isAdmin && (
          <button
            onClick={() => setActiveTab('permissions')}
            className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-t-xl transition-all border-b-2 whitespace-nowrap ${
              activeTab === 'permissions'
                ? 'border-teal-600 text-teal-700 bg-white shadow-sm'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-teal-600" />
            <span>भूमिका तथा अनुमति</span>
          </button>
        )}

        {/* Tab: Staff */}
        <button
          onClick={() => setActiveTab('staff')}
          className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-t-xl transition-all border-b-2 whitespace-nowrap ${
            activeTab === 'staff'
              ? 'border-teal-600 text-teal-700  bg-white  shadow-sm'
              : 'border-transparent text-slate-500 hover:text-slate-700 '
          }`}
        >
          <Users className="w-4 h-4" />
          <span>{t.setup.tabs.staff}</span>
          <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-slate-100  text-slate-600 ">
            {employees.length}
          </span>
        </button>
      </div>

      {/* ============================================================= */}
      {/* TAB 1: ITEMS MANAGEMENT (वस्तु तथा सामग्री: SKU, ACC_CODE)     */}
      {/* ============================================================= */}
      {activeTab === 'items' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50  p-4 rounded-2xl border border-slate-200 ">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 w-full sm:w-auto flex-1 max-w-xl">
              <div className="relative w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder={t.setup.items.searchPlaceholder}
                  className="w-full pl-10 pr-4 py-2 text-xs rounded-xl bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600"
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto w-full sm:w-auto">
                {['all', 'paper', 'ink', 'stamp', 'service'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setItemCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      itemCategoryFilter === cat
                        ? 'bg-teal-600 text-white shadow-sm'
                        : 'bg-white  text-slate-600  hover:bg-slate-100  border border-slate-200 '
                    }`}
                  >
                    {cat === 'all'
                      ? 'सबै'
                      : cat === 'paper'
                      ? 'कागज'
                      : cat === 'ink'
                      ? 'मसी'
                      : cat === 'stamp'
                      ? 'छाप'
                      : 'सेवा'}
                  </button>
                ))}
              </div>
            </div>

            <Button
              variant="primary"
              disabled={!isAdmin}
              onClick={() => setIsItemModalOpen(true)}
              className="shrink-0 w-full sm:w-auto"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              {t.setup.items.newItem}
            </Button>
          </div>

          {loadingItems ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
            </div>
          ) : filteredItems.length === 0 ? (
            <Card className="text-center py-16 text-slate-500">
              <Package className="w-10 h-10 mx-auto mb-2 text-slate-400 opacity-60" />
              <p className="text-sm font-semibold">कुनै वस्तु फेला परेन।</p>
              {isAdmin && (
                <Button
                  variant="outline"
                  onClick={() => setIsItemModalOpen(true)}
                  className="mt-4"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  पहिलो वस्तु थप्नुहोस्
                </Button>
              )}
            </Card>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 ">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50  text-slate-500 uppercase text-[10px] tracking-wider font-semibold border-b border-slate-200 ">
                  <tr>
                    <th className="py-3 px-4">{t.setup.items.sku}</th>
                    <th className="py-3 px-4">{t.setup.items.accCode}</th>
                    <th className="py-3 px-4">{t.setup.items.name}</th>
                    <th className="py-3 px-4">{t.setup.items.category}</th>
                    <th className="py-3 px-4">{t.setup.items.detail}</th>
                    <th className="py-3 px-4 text-right">{t.setup.items.rate}</th>
                    <th className="py-3 px-4 text-center">{t.common.status}</th>
                    {isAdmin && <th className="py-3 px-4 text-center">{t.common.action}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100  bg-white ">
                  {filteredItems.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/50  transition-colors"
                    >
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-teal-700  bg-teal-50  px-2.5 py-1 rounded-md border border-teal-200 ">
                          <Barcode className="w-3.5 h-3.5" />
                          {item.sku}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-slate-700  bg-slate-100  px-2 py-0.5 rounded">
                          <Tag className="w-3 h-3 text-slate-400" />
                          {item.accCode}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 ">
                        {item.title}
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          variant={
                            item.category === 'paper'
                              ? 'blue'
                              : item.category === 'ink'
                              ? 'purple'
                              : item.category === 'stamp'
                              ? 'amber'
                              : 'teal'
                          }
                        >
                          {item.category === 'paper'
                            ? 'कागज (Paper)'
                            : item.category === 'ink'
                            ? 'मसी (Ink)'
                            : item.category === 'stamp'
                            ? 'छाप (Stamp)'
                            : item.category === 'service'
                            ? 'सेवा (Service)'
                            : item.category || 'अन्य'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-slate-500  max-w-xs truncate">
                        {item.detail || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 ">
                        {formatNepaliCurrency(Number(item.unitPrice || 0))}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge variant={item.isActive ? 'emerald' : 'slate'}>
                          {item.isActive ? 'सक्रिय' : 'निष्क्रिय'}
                        </Badge>
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() =>
                                toggleItemMutation.mutate({
                                  id: item.id,
                                  isActive: !item.isActive,
                                })
                              }
                              title={item.isActive ? 'निष्क्रिय बनाउनुहोस्' : 'सक्रिय बनाउनुहोस्'}
                              className={`p-1.5 rounded-lg border transition-colors ${
                                item.isActive
                                  ? 'border-amber-200  text-amber-600 hover:bg-amber-50 '
                                  : 'border-teal-200  text-teal-600 hover:bg-teal-50 '
                              }`}
                            >
                              {item.isActive ? (
                                <XCircle className="w-3.5 h-3.5" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm(`के तपाईं '${item.title}' वस्तु मेटाउन निश्चित हुनुहुन्छ?`)) {
                                  deleteItemMutation.mutate(item.id);
                                }
                              }}
                              title="मेटाउनुहोस्"
                              className="p-1.5 rounded-lg border border-rose-200  text-rose-600 hover:bg-rose-50  transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ============================================================= */}
      {/* TAB 2: FINISHING PROCESSES (फिनिसिङ तथा पोस्ट-प्रेस प्रक्रिया)  */}
      {/* ============================================================= */}
      {activeTab === 'finishing' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50  p-4 rounded-2xl border border-slate-200 ">
            <div>
              <h3 className="font-bold text-slate-900  text-base">
                {t.setup.finishing.title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                छपाईपछिको ल्यामिनेसन, बाइन्डिङ, क्रिजिङ, डाइ-कटिङ तथा युभी वार्निस प्रक्रियाहरू (setup_parameters)
              </p>
            </div>
            <Button
              variant="primary"
              disabled={!isAdmin}
              onClick={() => setIsFinishingModalOpen(true)}
              className="shrink-0"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              {t.setup.finishing.newFinishing}
            </Button>
          </div>

          {loadingFinishings ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
            </div>
          ) : finishings.length === 0 ? (
            <Card className="text-center py-16 text-slate-500">
              <Scissors className="w-10 h-10 mx-auto mb-2 text-slate-400 opacity-60" />
              <p className="text-sm font-semibold">कुनै फिनिसिङ प्रक्रिया फेला परेन।</p>
              {isAdmin && (
                <Button
                  variant="outline"
                  onClick={() => setIsFinishingModalOpen(true)}
                  className="mt-4"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  पहिलो प्रक्रिया थप्नुहोस्
                </Button>
              )}
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {finishings.map((f) => (
                <Card
                  key={f.id}
                  className={`p-5 flex flex-col justify-between border transition-all ${
                    f.isActive
                      ? 'border-slate-200  hover:border-teal-500/50'
                      : 'border-slate-200/60  opacity-70 bg-slate-100/40 '
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600  flex items-center justify-center shrink-0">
                        <Scissors className="w-5 h-5" />
                      </div>
                      <Badge variant={f.isActive ? 'emerald' : 'slate'}>
                        {f.isActive ? 'सक्रिय' : 'निष्क्रिय'}
                      </Badge>
                    </div>

                    <h4 className="font-bold text-slate-900  text-base mt-3 leading-snug">
                      {f.title}
                    </h4>

                    <div className="mt-2 space-y-1 text-xs">
                      <div className="flex items-center gap-1.5 text-slate-500">
                        <span className="font-mono text-slate-400">ID:</span>
                        <span className="font-mono font-semibold text-teal-600 ">
                          {f.uniqueIdentifier}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-500">
                        <span className="font-mono text-slate-400">Slug:</span>
                        <span className="font-mono text-slate-600 ">
                          {f.slug}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100  flex items-center justify-between">
                    <span className="text-[11px] font-mono text-slate-400">
                      क्रम: #{toNepaliDigits(f.orderby)}
                    </span>
                    {isAdmin && (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={toggleFinishingMutation.isPending}
                          onClick={() =>
                            toggleFinishingMutation.mutate({
                              id: f.id,
                              isActive: !f.isActive,
                            })
                          }
                          className="text-xs"
                        >
                          {f.isActive ? (
                            <span className="text-amber-600 hover:text-amber-700">निष्क्रिय</span>
                          ) : (
                            <span className="text-teal-600 hover:text-teal-700">सक्रिय</span>
                          )}
                        </Button>
                        <button
                          onClick={() => {
                            if (window.confirm(`के तपाईं '${f.title}' प्रक्रिया मेटाउन निश्चित हुनुहुन्छ?`)) {
                              deleteFinishingMutation.mutate(f.id);
                            }
                          }}
                          className="p-1.5 text-rose-500 hover:bg-rose-50  rounded-lg transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ============================================================= */}
      {/* TAB 3: PRODUCTION MACHINES (मेशिन प्रविष्टि)                   */}
      {/* ============================================================= */}
      {activeTab === 'machines' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50  p-4 rounded-2xl border border-slate-200 ">
            <div>
              <h3 className="font-bold text-slate-900  text-base">
                {t.setup.machines.title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                छापाखानामा प्रयोग हुने सबै अफसेट, डिजिटल, कटर, र बाइन्डिङ मेसिनहरूको सूची (setup_parameters)
              </p>
            </div>
            <Button
              variant="primary"
              disabled={!isAdmin}
              onClick={() => setIsMachineModalOpen(true)}
              className="shrink-0"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              {t.setup.machines.newMachine}
            </Button>
          </div>

          {loadingMachines ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
            </div>
          ) : machines.length === 0 ? (
            <Card className="text-center py-16 text-slate-500">
              <Printer className="w-10 h-10 mx-auto mb-2 text-slate-400 opacity-60" />
              <p className="text-sm font-semibold">हाल कुनै मेसिन दर्ता गरिएको छैन।</p>
              {isAdmin && (
                <Button
                  variant="outline"
                  onClick={() => setIsMachineModalOpen(true)}
                  className="mt-4"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  पहिलो मेसिन थप्नुहोस्
                </Button>
              )}
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {machines.map((machine) => (
                <Card
                  key={machine.id}
                  className={`p-5 flex flex-col justify-between border transition-all ${
                    machine.isActive
                      ? 'border-slate-200  hover:border-teal-500/50'
                      : 'border-slate-200/60  opacity-70 bg-slate-100/40 '
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600  flex items-center justify-center shrink-0">
                        <Printer className="w-5 h-5" />
                      </div>
                      <Badge variant={machine.isActive ? 'emerald' : 'slate'}>
                        {machine.isActive ? t.setup.machines.active : t.setup.machines.inactive}
                      </Badge>
                    </div>
                    <h4 className="font-bold text-slate-900  text-base mt-3 leading-snug">
                      {machine.title}
                    </h4>

                    <div className="mt-2 space-y-1 text-xs text-slate-500">
                      {machine.detail?.model && (
                        <p className="font-mono">
                          मोडल:{' '}
                          <span className="text-slate-700  font-semibold">
                            {machine.detail.model}
                          </span>
                        </p>
                      )}
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-slate-400">ID:</span>
                        <span className="font-mono font-semibold text-teal-600 ">
                          {machine.uniqueIdentifier}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-slate-400">Slug:</span>
                        <span className="font-mono text-slate-600 ">
                          {machine.slug}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100  flex items-center justify-between">
                    <span className="text-[11px] font-mono text-slate-400">
                      क्रम: #{toNepaliDigits(machine.orderby)}
                    </span>
                    {isAdmin && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={toggleMachineMutation.isPending}
                        onClick={() =>
                          toggleMachineMutation.mutate({
                            id: machine.id,
                            isActive: !machine.isActive,
                          })
                        }
                        className="text-xs"
                      >
                        {machine.isActive ? (
                          <span className="text-amber-600 hover:text-amber-700">निष्क्रिय बनाउनुहोस्</span>
                        ) : (
                          <span className="text-teal-600 hover:text-teal-700">सक्रिय गर्नुहोस्</span>
                        )}
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ============================================================= */}
      {/* TAB 4: MEASUREMENT UNITS (मापन एकाइहरू)                         */}
      {/* ============================================================= */}
      {activeTab === 'units' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-4">
            <h3 className="font-bold text-slate-900  text-base">
              {t.setup.units.title}
            </h3>
            {loadingUnits ? (
              <div className="flex justify-center py-16">
                <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {units.map((unit) => (
                  <Card
                    key={unit.id}
                    className="p-4 flex items-center justify-between border border-slate-200 "
                  >
                    <div>
                      <h5 className="font-bold text-slate-900  text-sm">
                        {unit.title}
                      </h5>
                      <div className="text-xs text-slate-400 font-mono mt-0.5 space-y-0.5">
                        <p>संक्षिप्त (Slug): {unit.slug}</p>
                        <p>ID: {unit.uniqueIdentifier}</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <Badge variant="slate">{unit.slug}</Badge>
                      {isAdmin && (
                        <button
                          onClick={() =>
                            toggleUnitMutation.mutate({
                              id: unit.id,
                              isActive: !unit.isActive,
                            })
                          }
                          className="text-[10px] text-slate-400 hover:text-teal-600"
                        >
                          {unit.isActive ? 'सक्रिय' : 'बन्द'}
                        </button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Add Unit Form Card */}
          {isAdmin && (
            <Card className="p-5 border border-slate-200  h-fit space-y-4">
              <h4 className="font-bold text-slate-900  text-sm">
                {t.setup.units.newUnit}
              </h4>
              <form onSubmit={handleCreateUnit} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700  mb-1">
                    {t.setup.units.name} *
                  </label>
                  <input
                    type="text"
                    required
                    value={unitForm.title}
                    onChange={(e) => setUnitForm({ ...unitForm, title: e.target.value })}
                    placeholder={t.setup.units.namePlaceholder}
                    className="w-full text-xs px-3 py-2 rounded-xl bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600 "
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700  mb-1">
                    {t.setup.units.abbreviation} (Slug) *
                  </label>
                  <input
                    type="text"
                    required
                    value={unitForm.slug}
                    onChange={(e) => setUnitForm({ ...unitForm, slug: e.target.value })}
                    placeholder={t.setup.units.abbrPlaceholder}
                    className="w-full text-xs px-3 py-2 rounded-xl bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600 "
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700  mb-1">
                    क्रम (Sort Order)
                  </label>
                  <input
                    type="number"
                    value={unitForm.orderby}
                    onChange={(e) => setUnitForm({ ...unitForm, orderby: Number(e.target.value) })}
                    className="w-full text-xs px-3 py-2 rounded-xl bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600 "
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  className="w-full"
                  disabled={createUnitMutation.isPending}
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  {t.common.add}
                </Button>
              </form>
            </Card>
          )}
        </div>
      )}

      {/* ============================================================= */}
      {/* TAB 5: CLIENTS / CUSTOMERS (ग्राहक दर्ता)                       */}
      {/* ============================================================= */}
      {activeTab === 'clients' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50  p-4 rounded-2xl border border-slate-200 ">
            <div className="relative flex-1 w-full max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder={t.setup.clients.searchPlaceholder}
                className="w-full pl-10 pr-4 py-2 text-xs rounded-xl bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600"
              />
            </div>
            <Button
              variant="primary"
              onClick={() => setIsClientModalOpen(true)}
              className="shrink-0 w-full sm:w-auto"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              {t.setup.clients.newClient}
            </Button>
          </div>

          {loadingCustomers ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
            </div>
          ) : customers.length === 0 ? (
            <Card className="text-center py-16 text-slate-500">
              <Building2 className="w-10 h-10 mx-auto mb-2 text-slate-400 opacity-60" />
              <p className="text-sm font-semibold">कुनै ग्राहक फेला परेन।</p>
              <Button
                variant="outline"
                onClick={() => setIsClientModalOpen(true)}
                className="mt-4"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                नयाँ ग्राहक दर्ता गर्नुहोस्
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {customers.map((c) => (
                <Card
                  key={c.id}
                  className="p-5 border border-slate-200  hover:border-teal-500/40 transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600  flex items-center justify-center shrink-0">
                        {c.companyName ? <Building2 className="w-5 h-5" /> : <Users className="w-5 h-5" />}
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900  text-base">
                          {c.companyName || c.contactPerson}
                        </h4>
                        {c.companyName && (
                          <p className="text-xs text-slate-500">सम्पर्क: {c.contactPerson}</p>
                        )}
                      </div>
                    </div>
                    {c.pan && (
                      <span className="px-2 py-0.5 text-[10px] font-mono font-semibold rounded bg-slate-100  text-slate-600 ">
                        प्यान: {c.pan}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100  grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 ">
                    {c.mobile && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>{c.mobile}</span>
                      </div>
                    )}
                    {c.email && (
                      <div className="flex items-center gap-2 truncate">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{c.email}</span>
                      </div>
                    )}
                    {c.address && (
                      <div className="flex items-center gap-2 sm:col-span-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{c.address}</span>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ============================================================= */}
      {/* TAB 6: STAFF & OPERATORS (कर्मचारी तथा अपरेटर सेटअप - RBAC)    */}
      {/* ============================================================= */}
      {activeTab === 'staff' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50  p-4 rounded-2xl border border-slate-200 ">
            <div>
              <h3 className="font-bold text-slate-900  text-base">
                {t.setup.staff.title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                प्रेसका कर्मचारीहरू, तोकिएका शाखाहरू र भूमिका-आधारित पहुँच (RBAC)
              </p>
            </div>
            <Button
              variant="primary"
              disabled={!isAdmin}
              onClick={() => setIsStaffModalOpen(true)}
              className="shrink-0"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              {t.setup.staff.newStaff}
            </Button>
          </div>

          {loadingStaff ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 ">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50  text-slate-500 uppercase text-[10px] tracking-wider font-semibold border-b border-slate-200 ">
                  <tr>
                    <th className="py-3 px-4">{t.setup.staff.code}</th>
                    <th className="py-3 px-4">{t.setup.staff.name}</th>
                    <th className="py-3 px-4">{t.setup.staff.department}</th>
                    <th className="py-3 px-4">{t.setup.staff.role}</th>
                    <th className="py-3 px-4">{t.setup.staff.designation}</th>
                    <th className="py-3 px-4">{t.setup.staff.phone}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100  bg-white ">
                  {employees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/50 ">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900 ">
                        {emp.employeeCode}
                        {emp.username && (
                          <div className="text-[10px] text-teal-600 font-normal">@{emp.username}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 ">
                        {emp.nameNepali}
                        {emp.email && <div className="text-[10px] text-slate-400">{emp.email}</div>}
                      </td>
                      <td className="py-3 px-4">
                        {emp.department ? (
                          <span
                            className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold"
                            style={{
                              backgroundColor: `${emp.department.color || '#475569'}20`,
                              color: emp.department.color || '#475569',
                            }}
                          >
                            {emp.department.nameNepali}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          variant={
                            emp.role === 'admin'
                              ? 'rose'
                              : emp.role === 'print'
                              ? 'teal'
                              : emp.role === 'design'
                              ? 'purple'
                              : 'blue'
                          }
                        >
                          {emp.role.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-slate-600 ">
                        {emp.designationNepali}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 ">
                        {emp.phone || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL 1: ADD ITEM (वस्तु तथा कच्चा सामग्री)                    */}
      {/* ============================================================= */}
      <Modal
        isOpen={isItemModalOpen}
        onClose={() => setIsItemModalOpen(false)}
        title={t.setup.items.newItem}
      >
        <form onSubmit={handleCreateItem} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700  mb-1">
                {t.setup.items.sku} (Stock Keeping Unit) *
              </label>
              <Input
                required
                value={itemForm.sku}
                onChange={(e) => setItemForm({ ...itemForm, sku: e.target.value })}
                placeholder={t.setup.items.skuPlaceholder}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700  mb-1">
                {t.setup.items.accCode} (General Ledger) *
              </label>
              <Input
                required
                value={itemForm.accCode}
                onChange={(e) => setItemForm({ ...itemForm, accCode: e.target.value })}
                placeholder={t.setup.items.accCodePlaceholder}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700  mb-1">
              {t.setup.items.name} *
            </label>
            <Input
              required
              value={itemForm.title}
              onChange={(e) => setItemForm({ ...itemForm, title: e.target.value })}
              placeholder={t.setup.items.titlePlaceholder}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700  mb-1">
                {t.setup.items.category}
              </label>
              <Select
                value={itemForm.category}
                onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
                options={[
                  { value: 'paper', label: 'कागज (Paper)' },
                  { value: 'ink', label: 'मसी (Ink)' },
                  { value: 'plate', label: 'प्लेट (Plate)' },
                  { value: 'stamp', label: 'छाप (Stamp Material)' },
                  { value: 'chemical', label: 'रसायन (Chemicals)' },
                  { value: 'service', label: 'सेवा (Service / Labor)' },
                  { value: 'other', label: 'अन्य सामग्री (Other)' },
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700  mb-1">
                {t.setup.items.rate}
              </label>
              <Input
                type="number"
                step="0.01"
                value={itemForm.unitPrice}
                onChange={(e) => setItemForm({ ...itemForm, unitPrice: Number(e.target.value) })}
                placeholder="550.00"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700  mb-1">
              {t.setup.items.detail}
            </label>
            <textarea
              rows={3}
              value={itemForm.detail}
              onChange={(e) => setItemForm({ ...itemForm, detail: e.target.value })}
              placeholder={t.setup.items.detailPlaceholder}
              className="w-full text-xs px-3 py-2 rounded-xl bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600  placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 ">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsItemModalOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={createItemMutation.isPending}
            >
              {createItemMutation.isPending ? t.common.loading : t.common.save}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ============================================================= */}
      {/* MODAL 2: ADD FINISHING PROCESS                                 */}
      {/* ============================================================= */}
      <Modal
        isOpen={isFinishingModalOpen}
        onClose={() => setIsFinishingModalOpen(false)}
        title={t.setup.finishing.newFinishing}
      >
        <form onSubmit={handleCreateFinishing} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700  mb-1">
              {t.setup.finishing.name} *
            </label>
            <Input
              required
              value={finishingForm.title}
              onChange={(e) => setFinishingForm({ ...finishingForm, title: e.target.value })}
              placeholder={t.setup.finishing.namePlaceholder}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700  mb-1">
                {t.setup.finishing.slug} *
              </label>
              <Input
                required
                value={finishingForm.slug}
                onChange={(e) => setFinishingForm({ ...finishingForm, slug: e.target.value })}
                placeholder={t.setup.finishing.slugPlaceholder}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700  mb-1">
                {t.setup.finishing.uniqueIdentifier}
              </label>
              <Input
                value={finishingForm.uniqueIdentifier}
                onChange={(e) =>
                  setFinishingForm({ ...finishingForm, uniqueIdentifier: e.target.value })
                }
                placeholder="उदा. fin_uv_varnish"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700  mb-1">
              {t.setup.finishing.orderby}
            </label>
            <Input
              type="number"
              value={finishingForm.orderby}
              onChange={(e) =>
                setFinishingForm({ ...finishingForm, orderby: Number(e.target.value) })
              }
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 ">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsFinishingModalOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={createFinishingMutation.isPending}
            >
              {createFinishingMutation.isPending ? t.common.loading : t.common.save}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ============================================================= */}
      {/* MODAL 3: ADD PRODUCTION MACHINE                                */}
      {/* ============================================================= */}
      <Modal
        isOpen={isMachineModalOpen}
        onClose={() => setIsMachineModalOpen(false)}
        title={t.setup.machines.newMachine}
      >
        <form onSubmit={handleCreateMachine} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700  mb-1">
              {t.setup.machines.name} *
            </label>
            <Input
              required
              value={machineForm.title}
              onChange={(e) => setMachineForm({ ...machineForm, title: e.target.value })}
              placeholder={t.setup.machines.placeholder}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700  mb-1">
                {t.setup.machines.model}
              </label>
              <Input
                value={machineForm.model}
                onChange={(e) => setMachineForm({ ...machineForm, model: e.target.value })}
                placeholder={t.setup.machines.modelPlaceholder}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700  mb-1">
                स्लग कोड (Slug)
              </label>
              <Input
                value={machineForm.slug}
                onChange={(e) => setMachineForm({ ...machineForm, slug: e.target.value })}
                placeholder="उदा. heidelberg-sm-74"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700  mb-1">
                युनिक आइडेन्टिफायर (Unique Identifier)
              </label>
              <Input
                value={machineForm.uniqueIdentifier}
                onChange={(e) =>
                  setMachineForm({ ...machineForm, uniqueIdentifier: e.target.value })
                }
                placeholder="उदा. mach_sm74_heidelberg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700  mb-1">
                क्रम (Orderby)
              </label>
              <Input
                type="number"
                value={machineForm.orderby}
                onChange={(e) =>
                  setMachineForm({ ...machineForm, orderby: Number(e.target.value) })
                }
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 ">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsMachineModalOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={createMachineMutation.isPending}
            >
              {createMachineMutation.isPending ? t.common.loading : t.common.save}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ============================================================= */}
      {/* MODAL 4: ADD CLIENT / CUSTOMER                                */}
      {/* ============================================================= */}
      <Modal
        isOpen={isClientModalOpen}
        onClose={() => setIsClientModalOpen(false)}
        title={t.setup.clients.newClient}
      >
        <form onSubmit={handleCreateCustomer} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700  mb-1">
              {t.setup.clients.companyName}
            </label>
            <Input
              value={clientForm.companyName}
              onChange={(e) => setClientForm({ ...clientForm, companyName: e.target.value })}
              placeholder={t.setup.clients.companyPlaceholder}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700  mb-1">
              {t.setup.clients.contactPerson} *
            </label>
            <Input
              required
              value={clientForm.contactPerson}
              onChange={(e) => setClientForm({ ...clientForm, contactPerson: e.target.value })}
              placeholder={t.setup.clients.contactPlaceholder}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700  mb-1">
                {t.setup.clients.pan}
              </label>
              <Input
                value={clientForm.pan}
                onChange={(e) => setClientForm({ ...clientForm, pan: e.target.value })}
                placeholder={t.setup.clients.panPlaceholder}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700  mb-1">
                {t.setup.clients.mobile}
              </label>
              <Input
                value={clientForm.mobile}
                onChange={(e) => setClientForm({ ...clientForm, mobile: e.target.value })}
                placeholder={t.setup.clients.mobilePlaceholder}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700  mb-1">
              {t.setup.clients.email}
            </label>
            <Input
              type="email"
              value={clientForm.email}
              onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })}
              placeholder="client@example.com"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700  mb-1">
              {t.setup.clients.address}
            </label>
            <Input
              value={clientForm.address}
              onChange={(e) => setClientForm({ ...clientForm, address: e.target.value })}
              placeholder={t.setup.clients.addressPlaceholder}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 ">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsClientModalOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={createCustomerMutation.isPending}
            >
              {createCustomerMutation.isPending ? t.common.loading : t.common.save}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ============================================================= */}
      {/* MODAL 5: ADD STAFF / EMPLOYEE (ADMIN ONLY)                    */}
      {/* ============================================================= */}
      <Modal
        isOpen={isStaffModalOpen}
        onClose={() => setIsStaffModalOpen(false)}
        title={t.setup.staff.newStaff}
      >
        <form onSubmit={handleCreateStaff} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700  mb-1">
              {t.setup.staff.name} *
            </label>
            <Input
              required
              value={staffForm.nameNepali}
              onChange={(e) => setStaffForm({ ...staffForm, nameNepali: e.target.value })}
              placeholder="उदा. दीपक महर्जन"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                प्रयोगकर्ता नाम (Username)
              </label>
              <Input
                value={staffForm.username}
                onChange={(e) => setStaffForm({ ...staffForm, username: e.target.value })}
                placeholder="उदा. deepak"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.setup.staff.phone} *
              </label>
              <Input
                required
                value={staffForm.phone}
                onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                placeholder="उदा. ९८४१२३४५६७"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.setup.staff.email}
            </label>
            <Input
              type="email"
              value={staffForm.email}
              onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
              placeholder="staff@printflow.local"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700  mb-1">
                {t.setup.staff.department}
              </label>
              <Select
                value={staffForm.departmentId}
                onChange={(e) => setStaffForm({ ...staffForm, departmentId: e.target.value })}
                options={[
                  { value: '', label: 'विभाग छान्नुहोस्' },
                  ...departments.map((d) => ({ value: d.id, label: d.nameNepali })),
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700  mb-1">
                {t.setup.staff.role} *
              </label>
              <Select
                value={staffForm.role}
                onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value as UserRole })}
                options={[
                  { value: 'admin', label: t.roles.admin },
                  { value: 'design', label: t.roles.design },
                  { value: 'print', label: t.roles.print },
                  { value: 'post_print', label: t.roles.post_print },
                  { value: 'delivery', label: t.roles.delivery },
                  { value: 'accounting', label: t.roles.accounting },
                ]}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700  mb-1">
              {t.setup.staff.designation} *
            </label>
            <Input
              required
              value={staffForm.designationNepali}
              onChange={(e) => setStaffForm({ ...staffForm, designationNepali: e.target.value })}
              placeholder="उदा. वरिष्ठ अफसेट अपरेटर"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 ">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsStaffModalOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={createStaffMutation.isPending}
            >
              {createStaffMutation.isPending ? t.common.loading : t.common.save}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
