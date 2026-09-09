import React, { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Printer,
  Users,
  Building2,
  Ruler,
  Plus,
  PlusCircle,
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
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { TableToolbar } from '../../components/TableToolbar';
import { t, formatNepaliCurrency, toNepaliDigits } from '../../locales/i18n';

type SetupTab = 'items' | 'finishing' | 'machines' | 'units' | 'clients' | 'staff' | 'permissions';

export const SetupPage: React.FC<{ section?: 'items' | 'staff' | 'permissions'; embedded?: boolean }> = ({ section, embedded = false }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get('tab');
  const activeTab: SetupTab = section || (['finishing', 'machines', 'units', 'clients'].includes(urlTab || '') ? urlTab as SetupTab : 'finishing');
  const handleTabChange = (tab: SetupTab) => setSearchParams({ tab });
  const queryClient = useQueryClient();
  const currentRole = getActiveRole();
  const isAdmin = currentRole === 'admin';
  // =================================================================
  // 5. Role-Based Permissions Management (अनुमति व्यवस्थापन)
  // =================================================================
  const { data: permMatrix, isLoading: loadingPerms } = useQuery({
    queryKey: ['role-permissions'],
    queryFn: api.getRolePermissions,
    enabled: activeTab === 'permissions',
  });

  const [localPerms, setLocalPerms] = useState<Record<string, string[]>>({});
  const [hasPermChanges, setHasPermChanges] = useState(false);
  const [confirmation, setConfirmation] = useState<{ title: string; description: string; confirmLabel: string; action: () => void } | null>(null);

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
        if (role === 'admin' || role === 'accounting') return Promise.resolve();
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

  const groupedPermissions = React.useMemo(() => {
    if (!permMatrix?.permissionsList) return {};
    return permMatrix.permissionsList.reduce((acc, p) => {
      const cat = p.category || 'सामान्य';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(p);
      return acc;
    }, {} as Record<string, typeof permMatrix.permissionsList>);
  }, [permMatrix]);

  const matrixRoles = React.useMemo(() => {
    if (!permMatrix?.roles) return [];
    return permMatrix.roles.filter((r) => r.key !== 'admin' && r.key !== 'accounting');
  }, [permMatrix]);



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
      queryClient.invalidateQueries({ queryKey: ['drafted-lists'] });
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

  const { data: draftedProducts = [] } = useQuery({
    queryKey: ['drafted-lists', 'product'],
    queryFn: () => api.getDraftedLists('product'),
    enabled: activeTab === 'items',
  });
  const { data: catalogForDrafts = [] } = useQuery({
    queryKey: ['items', 'catalog'], queryFn: () => api.getItems(), enabled: activeTab === 'items',
  });
  const pendingProducts = draftedProducts.filter((draft, index, all) => !draft.isConverted &&
    !catalogForDrafts.some(item => item.title.trim().toLowerCase() === draft.title.trim().toLowerCase()) &&
    all.findIndex(other => other.title.trim().toLowerCase() === draft.title.trim().toLowerCase()) === index);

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
        accountCode: '',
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
        accountCode: '',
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
      accountCode: clientForm.accountCode.trim() || undefined,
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
  const [staffSearch, setStaffSearch] = useState('');
  const [staffDepartmentFilter, setStaffDepartmentFilter] = useState('all');
  const [staffForm, setStaffForm] = useState({
    username: '',
    password: '',
    accountCode: '',
    nameNepali: '',
    phone: '',
    email: '',
    departmentId: '',
    designationNepali: '',
    role: '' as UserRole,
    roleId: '',
  });

  const { data: employees = [], isLoading: loadingStaff } = useQuery({
    queryKey: ['employees'],
    queryFn: api.getEmployees,
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: api.getDepartments,
  });
  const { data: roles = [] } = useQuery({ queryKey: ['roles'], queryFn: api.getRoles });
  const filteredEmployees = employees.filter(employee => {
    const query = staffSearch.trim().toLowerCase();
    const matchesQuery = !query || [employee.employeeCode, employee.accountCode, employee.nameNepali, employee.phone, employee.department?.nameNepali, employee.role].some(value => value?.toLowerCase().includes(query));
    return matchesQuery && (staffDepartmentFilter === 'all' || employee.departmentId === staffDepartmentFilter);
  });

  const createStaffMutation = useMutation({
    mutationFn: api.createEmployee,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      setIsStaffModalOpen(false);
      setStaffForm({
        username: '',
        password: '',
    accountCode: '',
        nameNepali: '',
        phone: '',
        email: '',
        departmentId: '',
        designationNepali: '',
        role: '',
        roleId: '',
      });
    },
  });

  const handleCreateStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.nameNepali.trim()) return;
    if (staffForm.password.length < 10) return;
    createStaffMutation.mutate({
      accountCode: staffForm.accountCode.trim() || null,
      username: staffForm.username.trim().toLowerCase() || undefined,
      password: staffForm.password,
      nameNepali: staffForm.nameNepali.trim(),
      phone: staffForm.phone.trim(),
      email: staffForm.email.trim() || undefined,
      departmentId: staffForm.departmentId || undefined,
      designationNepali: staffForm.designationNepali.trim() || 'कर्मचारी',
      roleId: staffForm.roleId || undefined,
    });
  };

  if (!section && urlTab === 'items') return <Navigate to="/inventory?tab=items" replace />;
  if (!section && urlTab === 'staff') return <Navigate to="/employees" replace />;
  if (!section && urlTab === 'permissions') return <Navigate to="/permissions" replace />;
  return (
    <div className="space-y-6">
      {!embedded && <PageHeader title={section === 'staff' ? t.setup.tabs.staff : section === 'permissions' ? t.rearrangement.permissions : t.setup.title} subtitle={section === 'staff' ? t.rearrangement.employeeSubtitle : section === 'permissions' ? t.rearrangement.permissionSubtitle : t.setup.subtitle} />}

      {/* Non-Admin Informational Banner */}
      {!isAdmin && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-none p-4 flex items-center gap-3 text-amber-800  text-sm">
          <ShieldAlert className="w-5 h-5 shrink-0 text-amber-500" />
          <p>
            <strong>सूचना:</strong> तपाईं <strong>{currentRole}</strong> भूमिकामा हुनुहुन्छ। सेटअप प्रविष्टिहरू,
            वस्तु दर्ता, मेसिन परिमार्जन तथा कर्मचारी दर्ता गर्न <strong>प्रशासक (admin)</strong> भूमिका आवश्यक पर्दछ।
          </p>
        </div>
      )}

      {!section && <div className="flex border-b border-stone-200 gap-2 overflow-x-auto">
        {(['finishing', 'machines', 'units', 'clients'] as const).map(tab => <button key={tab} onClick={() => handleTabChange(tab)} className={activeTab === tab ? 'px-4 py-3 border-b-2 border-stone-900 font-bold' : 'px-4 py-3 text-stone-500'}>{t.setup.tabs[tab]}</button>)}
      </div>}
      {/* ============================================================= */}
      {/* TAB 1: ITEMS MANAGEMENT (वस्तु तथा सामग्री: SKU, ACC_CODE)     */}
      {/* ============================================================= */}
      {activeTab === 'items' && (
        <div className="space-y-4">
          {pendingProducts.length > 0 && <Card title="अर्डरबाट आएका नयाँ सामान" subtitle="ड्राफ्ट विवरण जाँचेर स्थायी वस्तु सूचीमा थप्नुहोस्।">
            <div className="max-h-60 overflow-y-auto divide-y divide-stone-200">{pendingProducts.map(draft => <div key={draft.id} className="flex items-center justify-between gap-3 py-2">
              <span className="text-sm font-semibold">{draft.title}</span>
              <Button disabled={!isAdmin} onClick={() => { setItemForm({ sku: '', accCode: '4010-PRINT-REV', title: draft.title, category: 'other', unitPrice: 0, detail: draft.detail?.remarks || '' }); setIsItemModalOpen(true); }}>सूचीमा थप्नुहोस्</Button>
            </div>)}</div>
          </Card>}
          {loadingItems ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-stone-600" />
            </div>
          ) : filteredItems.length === 0 ? (
            <Card className="text-center py-16 text-slate-500">
              <Package className="w-10 h-10 mx-auto mb-2 text-slate-400 opacity-60" />
              <p className="text-sm font-semibold">कुनै वस्तु फेला परेन।</p>
              {isAdmin && (
                <Button
                  variant="outline"
                  icon={<PlusCircle size={18} />}
                  onClick={() => setIsItemModalOpen(true)}
                  className="mt-4"
                >
                  पहिलो वस्तु थप्नुहोस्
                </Button>
              )}
            </Card>
          ) : (
            <div className="overflow-x-auto rounded-none border border-slate-200 ">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50  text-slate-500 uppercase text-[10px] tracking-wider font-semibold border-b border-slate-200 ">
                  <tr className="normal-case"><td colSpan={isAdmin ? 8 : 7} className="p-0 bg-white border-b border-slate-200"><TableToolbar search={itemSearch} setSearch={setItemSearch} placeholder={t.setup.items.searchPlaceholder} filters={['all', 'paper', 'ink', 'stamp', 'service'].map(cat => <button key={cat} onClick={() => setItemCategoryFilter(cat)} className={`px-2 py-1 ${itemCategoryFilter === cat ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100'}`}>{cat === 'all' ? 'सबै' : cat === 'paper' ? 'कागज' : cat === 'ink' ? 'मसी' : cat === 'stamp' ? 'छाप' : 'सेवा'}</button>)} action={<Button size="sm" variant="primary" disabled={!isAdmin} onClick={() => setIsItemModalOpen(true)} icon={<PlusCircle size={15} />}>{t.setup.items.newItem}</Button>} /></td></tr>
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
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-teal-700  bg-teal-50  px-2.5 py-1 rounded-none border border-teal-200 ">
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
                              className={`p-1.5 rounded-none border transition-colors ${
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
                              onClick={() => setConfirmation({
                                title: 'वस्तु हटाउनुहोस्',
                                description: `के तपाईं '${item.title}' वस्तु हटाउन निश्चित हुनुहुन्छ?`,
                                confirmLabel: 'वस्तु हटाउनुहोस्',
                                action: () => deleteItemMutation.mutate(item.id),
                              })}
                              title="मेटाउनुहोस्"
                              className="p-1.5 rounded-none border border-rose-200  text-rose-600 hover:bg-rose-50  transition-colors"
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
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50  p-4 rounded-none border border-slate-200 ">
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
              icon={<PlusCircle size={18} />}
              className="shrink-0"
            >
              {t.setup.finishing.newFinishing}
            </Button>
          </div>

          {loadingFinishings ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-stone-600" />
            </div>
          ) : finishings.length === 0 ? (
            <Card className="text-center py-16 text-slate-500">
              <Scissors className="w-10 h-10 mx-auto mb-2 text-slate-400 opacity-60" />
              <p className="text-sm font-semibold">कुनै फिनिसिङ प्रक्रिया फेला परेन।</p>
              {isAdmin && (
                <Button
                  variant="outline"
                  icon={<PlusCircle size={18} />}
                  onClick={() => setIsFinishingModalOpen(true)}
                  className="mt-4"
                >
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
                      <div className="w-10 h-10 rounded-none bg-purple-500/10 text-purple-600  flex items-center justify-center shrink-0">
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
                          onClick={() => setConfirmation({
                            title: 'प्रक्रिया हटाउनुहोस्',
                            description: `के तपाईं '${f.title}' प्रक्रिया हटाउन निश्चित हुनुहुन्छ?`,
                            confirmLabel: 'प्रक्रिया हटाउनुहोस्',
                            action: () => deleteFinishingMutation.mutate(f.id),
                          })}
                          className="p-1.5 text-rose-500 hover:bg-rose-50  rounded-none transition-colors"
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
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50  p-4 rounded-none border border-slate-200 ">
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
              icon={<PlusCircle size={18} />}
              className="shrink-0"
            >
              {t.setup.machines.newMachine}
            </Button>
          </div>

          {loadingMachines ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-stone-600" />
            </div>
          ) : machines.length === 0 ? (
            <Card className="text-center py-16 text-slate-500">
              <Printer className="w-10 h-10 mx-auto mb-2 text-slate-400 opacity-60" />
              <p className="text-sm font-semibold">हाल कुनै मेसिन दर्ता गरिएको छैन।</p>
              {isAdmin && (
                <Button
                  variant="outline"
                  icon={<PlusCircle size={18} />}
                  onClick={() => setIsMachineModalOpen(true)}
                  className="mt-4"
                >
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
                      <div className="w-10 h-10 rounded-none bg-teal-500/10 text-teal-600  flex items-center justify-center shrink-0">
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
                    className="w-full text-xs px-3 py-2 rounded-none bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600 "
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
                    className="w-full text-xs px-3 py-2 rounded-none bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600 "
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
                    className="w-full text-xs px-3 py-2 rounded-none bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600 "
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  className="w-full"
                  disabled={createUnitMutation.isPending}
                  icon={<PlusCircle size={18} />}
                >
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
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-stone-50/80 p-4 rounded-none border border-stone-200">
            <div className="relative flex-1 w-full max-w-md">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder={t.setup.clients.searchPlaceholder}
                className="w-full pl-10 pr-4 py-2 text-xs rounded-none bg-white border border-stone-200 text-stone-900 font-semibold placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900/10 focus:border-stone-900 shadow-xs"
              />
            </div>
            <Button
              variant="primary"
              onClick={() => setIsClientModalOpen(true)}
              icon={<PlusCircle size={18} />}
              className="shrink-0 w-full sm:w-auto"
            >
              {t.setup.clients.newClient}
            </Button>
          </div>

          {loadingCustomers ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-stone-600" />
            </div>
          ) : customers.length === 0 ? (
            <Card className="text-center py-16 text-slate-500">
              <Building2 className="w-10 h-10 mx-auto mb-2 text-slate-400 opacity-60" />
              <p className="text-sm font-semibold">कुनै ग्राहक फेला परेन।</p>
              <Button
                variant="outline"
                icon={<PlusCircle size={18} />}
                onClick={() => setIsClientModalOpen(true)}
                className="mt-4"
              >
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
                      <div className="w-10 h-10 rounded-none bg-teal-500/10 text-teal-600  flex items-center justify-center shrink-0">
                        {c.companyName ? <Building2 className="w-5 h-5" /> : <Users className="w-5 h-5" />}
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900  text-base">
                          {c.companyName || c.contactPerson}
                        </h4>
                        <p className="text-xs text-stone-500">{t.rearrangement.accountCode}: {c.accountCode || '—'}</p>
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
          {loadingStaff ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
            </div>
          ) : (
            <div className="overflow-x-auto rounded-none border border-slate-200 ">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50  text-slate-500 uppercase text-[10px] tracking-wider font-semibold border-b border-slate-200 ">
                  <tr className="normal-case"><td colSpan={7} className="p-0 bg-white border-b border-slate-200"><TableToolbar search={staffSearch} setSearch={setStaffSearch} placeholder="कर्मचारी कोड, नाम, भूमिका वा फोन खोज्नुहोस्..." filters={<select value={staffDepartmentFilter} onChange={event => setStaffDepartmentFilter(event.target.value)} className="h-6 bg-transparent text-xs focus:outline-none"><option value="all">सबै विभाग</option>{departments.map(department => <option key={department.id} value={department.id}>{department.nameNepali}</option>)}</select>} action={<Button size="sm" variant="primary" disabled={!isAdmin} onClick={() => setIsStaffModalOpen(true)} icon={<PlusCircle size={15} />}>{t.setup.staff.newStaff}</Button>} /></td></tr>
                  <tr>
                    <th className="py-3 px-4">{t.setup.staff.code}</th>
                    <th className="py-3 px-4">{t.rearrangement.accountCode}</th>
                    <th className="py-3 px-4">{t.setup.staff.name}</th>
                    <th className="py-3 px-4">{t.setup.staff.department}</th>
                    <th className="py-3 px-4">{t.setup.staff.role}</th>
                    <th className="py-3 px-4">{t.setup.staff.designation}</th>
                    <th className="py-3 px-4">{t.setup.staff.phone}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100  bg-white ">
                  {filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/50 ">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900 ">
                        {emp.employeeCode}
                        {emp.username && (
                          <div className="text-[10px] text-teal-600 font-normal">@{emp.username}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">{emp.accountCode || '—'}</td>
                      <td className="py-3 px-4 font-medium text-slate-900 ">
                        {emp.nameNepali}
                        {emp.email && <div className="text-[10px] text-slate-400">{emp.email}</div>}
                      </td>
                      <td className="py-3 px-4">
                        {emp.department ? (
                          <span className="inline-flex items-center rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700">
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
      {/* TAB 7: ROLE-BASED PERMISSIONS MATRIX (भूमिका तथा अनुमति)     */}
      {/* ============================================================= */}
      {activeTab === 'permissions' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50 p-4 rounded-none border border-slate-200">
            <div>
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-teal-600" />
                भूमिका तथा मोड्युल अनुमति म्याट्रिक्स
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                प्रणालीका प्रत्येक मोड्युल र कार्यका लागि पद अनुसार पहुँच अधिकार (RBAC) सुरक्षित गर्नुहोस्।
              </p>
              <div className="flex items-center gap-2 mt-2 text-xs text-teal-800 bg-teal-50 border border-teal-200 px-3 py-1.5 rounded-none font-medium inline-flex">
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                <span>व्यवस्थापक (Admin) सँग प्रणालीका सम्पूर्ण अधिकारहरू स्वतः सुरक्षित रहन्छन्। (लेखापाल/Accountant को भूमिका हालको लागि निष्क्रिय गरिएको छ)</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                disabled={resetPermissionsMutation.isPending}
                onClick={() => setConfirmation({
                  title: 'अनुमति डिफल्टमा रिसेट गर्नुहोस्',
                  description: 'के तपाईं सबै अनुमतिहरू पूर्ववत (डिफल्ट) मा फर्काउन चाहनुहुन्छ?',
                  confirmLabel: 'डिफल्टमा रिसेट',
                  action: () => resetPermissionsMutation.mutate(),
                })}
                className="text-xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${resetPermissionsMutation.isPending ? 'animate-spin' : ''}`} />
                डिफल्टमा रिसेट
              </Button>

              <Button
                variant="primary"
                size="sm"
                disabled={!hasPermChanges || savePermissionsMutation.isPending}
                onClick={() => savePermissionsMutation.mutate()}
                className="text-xs"
              >
                <Save className={`w-3.5 h-3.5 mr-1.5 ${savePermissionsMutation.isPending ? 'animate-spin' : ''}`} />
                {savePermissionsMutation.isPending ? 'सुरक्षित गर्दै...' : 'परिवर्तन सुरक्षित गर्नुहोस्'}
              </Button>
            </div>
          </div>

          {hasPermChanges && (
            <div className="bg-amber-50 border border-amber-200 rounded-none px-4 py-2.5 flex items-center justify-between">
              <span className="text-xs font-medium text-amber-800">
                ⚠️ तपाईंले अनुमतिहरूमा परिवर्तन गर्नुभएको छ। परिवर्तन लागू गर्न "परिवर्तन सुरक्षित गर्नुहोस्" बटन थिच्नुहोस्।
              </span>
              <Button
                size="sm"
                variant="primary"
                disabled={savePermissionsMutation.isPending}
                onClick={() => savePermissionsMutation.mutate()}
                className="text-xs shrink-0 ml-3"
              >
                सुरक्षित गर्नुहोस्
              </Button>
            </div>
          )}

          {loadingPerms ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
            </div>
          ) : (
            <div className="overflow-x-auto rounded-none border border-slate-200 bg-white">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] tracking-wider font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3.5 px-4 min-w-[260px]">मोड्युल तथा अनुमति (Module & Action)</th>
                    {matrixRoles.map((r) => (
                      <th key={r.key} className="py-3.5 px-3 text-center min-w-[110px]">
                        <div className="font-bold text-slate-800">{r.label}</div>
                        <div className="text-[10px] text-slate-400 font-normal lowercase">{r.key}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {Object.entries(groupedPermissions).map(([category, items]) => (
                    <React.Fragment key={category}>
                      <tr className="bg-slate-100/60 font-bold text-slate-700 text-xs">
                        <td
                          colSpan={matrixRoles.length + 1}
                          className="py-2 px-4 border-t border-slate-200"
                        >
                          <span className="inline-flex items-center gap-1.5 text-teal-800">
                            📁 {category}
                          </span>
                        </td>
                      </tr>
                      {items.map((perm) => (
                        <tr key={perm.key} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">{perm.label}</div>
                            <div className="text-[11px] font-mono text-slate-400">{perm.key}</div>
                          </td>
                          {matrixRoles.map((r) => {
                            const isChecked = localPerms[r.key]?.includes(perm.key) ?? false;

                            return (
                              <td key={r.key} className="py-3 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => togglePermission(r.key, perm.key)}
                                  className={`inline-flex items-center justify-center w-7 h-7 rounded-none transition-all ${
                                    isChecked
                                      ? 'bg-stone-900 text-white shadow-xs hover:bg-stone-800 ring-2 ring-stone-900/15'
                                      : 'bg-stone-100 text-stone-300 hover:bg-stone-200 hover:text-stone-500 border border-stone-200'
                                  }`}
                                >
                                  {isChecked ? (
                                    <CheckCircle2 className="w-4 h-4" />
                                  ) : (
                                    <span className="w-2 h-2 rounded-full bg-slate-300" />
                                  )}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </React.Fragment>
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">पासवर्ड *</label>
              <Input
                required
                type="password"
                minLength={10}
                value={staffForm.password}
                onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                placeholder="कम्तीमा १० अक्षर"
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
              className="w-full text-xs px-3 py-2 rounded-none bg-slate-50/70 border border-slate-200/90 text-slate-900 font-semibold placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15 focus:border-teal-600  placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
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
          <Input label={t.rearrangement.accountCode} maxLength={100} value={clientForm.accountCode} onChange={e => setClientForm({ ...clientForm, accountCode: e.target.value })} />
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
          <Input label={t.rearrangement.accountCode} value={staffForm.accountCode} maxLength={100}
            onChange={(e) => setStaffForm({ ...staffForm, accountCode: e.target.value })} />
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
                required
                value={staffForm.roleId}
                onChange={(e) => setStaffForm({ ...staffForm, roleId: e.target.value })}
                options={[
                  { value: '', label: 'भूमिका छान्नुहोस्' },
                  ...roles.map((role) => ({ value: role.id, label: `${role.nameNepali} (${role.code})` })),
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
      <ConfirmDialog
        isOpen={!!confirmation}
        title={confirmation?.title || ''}
        description={confirmation?.description || ''}
        confirmLabel={confirmation?.confirmLabel || 'जारी राख्नुहोस्'}
        isPending={deleteItemMutation.isPending || deleteFinishingMutation.isPending || resetPermissionsMutation.isPending}
        onClose={() => setConfirmation(null)}
        onConfirm={() => {
          confirmation?.action();
          setConfirmation(null);
        }}
      />
    </div>
  );
};
