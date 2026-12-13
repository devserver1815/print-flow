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
  Pencil,
  KeyRound,
  FileText,
} from 'lucide-react';
import {
  api,
  SetupParameter,
  Item,
  Customer,
  Employee,
  UserRole,
} from '../../services/api';
import { useAuth } from '../../context/AuthContext';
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
import { CompanyInfoTab } from './CompanyInfoTab';

type SetupTab = 'items' | 'finishing' | 'machines' | 'units' | 'page-sizes' | 'company-info' | 'clients' | 'staff' | 'permissions';

export const SetupPage: React.FC<{ section?: SetupTab; embedded?: boolean }> = ({ section, embedded = false }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get('tab');
  const activeTab: SetupTab = section || (['finishing', 'machines', 'units', 'page-sizes', 'company-info', 'clients'].includes(urlTab || '') ? urlTab as SetupTab : 'finishing');
  const handleTabChange = (tab: SetupTab) => setSearchParams({ tab });
  const queryClient = useQueryClient();
  const { user, hasPermission } = useAuth();
  const currentRole = user?.role || '';
  const isAdmin = hasPermission('setup.manage');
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
      const promises = Object.entries(localPerms).filter(([role]) => role !== 'admin').map(([role, perms]) => {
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
    const preferredOrder = ['admin', 'accounting', 'design', 'print', 'post_print', 'delivery', 'store', 'user'];
    const roleOrder = new Map(preferredOrder.map((role, index) => [role, index]));
    return [...permMatrix.roles].sort((a, b) =>
      (roleOrder.get(a.key) ?? preferredOrder.length) - (roleOrder.get(b.key) ?? preferredOrder.length) ||
      a.label.localeCompare(b.label)
    );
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
  // 2. Finishing Processes (फिनिसिङ तथा पोस्ट-प्रेस प्रक्रियाहरू)
  // =================================================================
  const [finishingSearch, setFinishingSearch] = useState('');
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

  const filteredFinishings = finishings.filter((f) => {
    const q = finishingSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      f.title.toLowerCase().includes(q) ||
      f.slug.toLowerCase().includes(q) ||
      f.uniqueIdentifier.toLowerCase().includes(q)
    );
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
  const [machineSearch, setMachineSearch] = useState('');
  const [isMachineModalOpen, setIsMachineModalOpen] = useState(false);
  const [machineForm, setMachineForm] = useState({
    title: '',
    slug: '',
    uniqueIdentifier: '',
    model: '',
    ownerName: '',
    ownerId: '',
    orderby: 10,
  });

  const { data: machines = [], isLoading: loadingMachines } = useQuery({
    queryKey: ['parameters', 'machine'],
    queryFn: () => api.getParameters('machine'),
  });

  const filteredMachines = machines.filter((m) => {
    const q = machineSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      m.title.toLowerCase().includes(q) ||
      m.slug.toLowerCase().includes(q) ||
      m.uniqueIdentifier.toLowerCase().includes(q) ||
      (m.detail?.model && m.detail.model.toLowerCase().includes(q)) ||
      (m.detail?.ownerName && m.detail.ownerName.toLowerCase().includes(q))
    );
  });

  const createMachineMutation = useMutation({
    mutationFn: (data: Partial<SetupParameter>) =>
      api.createParameter({ ...data, group: 'machine' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parameters', 'machine'] });
      setIsMachineModalOpen(false);
      setMachineForm({ title: '', slug: '', uniqueIdentifier: '', model: '', ownerName: '', ownerId: '', orderby: 10 });
    },
  });

  const toggleMachineMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.updateParameter(id, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parameters', 'machine'] });
    },
  });

  const deleteMachineMutation = useMutation({
    mutationFn: (id: string) => api.deleteParameter(id),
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
      detail: {
        model: machineForm.model.trim(),
        ownerName: machineForm.ownerName.trim() || undefined,
        ownerId: machineForm.ownerId || undefined,
      },
      isActive: true,
    });
  };

  // =================================================================
  // 4. Measurement Units (मापन एकाइहरू - setup_parameters group: measurement_unit)
  // =================================================================
  const [unitSearch, setUnitSearch] = useState('');
  const [isUnitModalOpen, setIsUnitModalOpen] = useState(false);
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

  const filteredUnits = units.filter((u) => {
    const q = unitSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.title.toLowerCase().includes(q) ||
      u.slug.toLowerCase().includes(q) ||
      u.uniqueIdentifier.toLowerCase().includes(q)
    );
  });

  const createUnitMutation = useMutation({
    mutationFn: (data: Partial<SetupParameter>) =>
      api.createParameter({ ...data, group: 'measurement_unit' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parameters', 'measurement_unit'] });
      setIsUnitModalOpen(false);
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

  const deleteUnitMutation = useMutation({
    mutationFn: (id: string) => api.deleteParameter(id),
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
  // 4.5 Page Sizes (कागज / पेज साइजहरू - setup_parameters group: page_size)
  // =================================================================
  const [pageSizeSearch, setPageSizeSearch] = useState('');
  const [isPageSizeModalOpen, setIsPageSizeModalOpen] = useState(false);
  const [pageSizeForm, setPageSizeForm] = useState({
    title: '',
    slug: '',
    uniqueIdentifier: '',
    dimensions: '',
    orderby: 10,
  });

  const { data: pageSizes = [], isLoading: loadingPageSizes } = useQuery({
    queryKey: ['parameters', 'page_size'],
    queryFn: () => api.getParameters('page_size'),
  });

  const filteredPageSizes = pageSizes.filter((ps) => {
    const q = pageSizeSearch.trim().toLowerCase();
    if (!q) return true;
    const dims = typeof ps.detail === 'object' && ps.detail?.dimensions ? String(ps.detail.dimensions).toLowerCase() : '';
    return (
      ps.title.toLowerCase().includes(q) ||
      ps.slug.toLowerCase().includes(q) ||
      ps.uniqueIdentifier.toLowerCase().includes(q) ||
      dims.includes(q)
    );
  });

  const createPageSizeMutation = useMutation({
    mutationFn: (data: Partial<SetupParameter>) =>
      api.createParameter({ ...data, group: 'page_size' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parameters', 'page_size'] });
      setIsPageSizeModalOpen(false);
      setPageSizeForm({ title: '', slug: '', uniqueIdentifier: '', dimensions: '', orderby: 10 });
    },
  });

  const togglePageSizeMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.updateParameter(id, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parameters', 'page_size'] });
    },
  });

  const deletePageSizeMutation = useMutation({
    mutationFn: (id: string) => api.deleteParameter(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parameters', 'page_size'] });
    },
  });

  const handleCreatePageSize = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pageSizeForm.title.trim()) return;
    const slug = pageSizeForm.slug.trim() || pageSizeForm.title.trim().toLowerCase().replace(/[^a-zA-Z0-9]/g, '-');
    const uniqueIdentifier =
      pageSizeForm.uniqueIdentifier.trim() || `size_${slug.replace(/[^a-zA-Z0-9]/g, '_')}`;

    createPageSizeMutation.mutate({
      title: pageSizeForm.title.trim(),
      slug,
      uniqueIdentifier,
      orderby: Number(pageSizeForm.orderby || 10),
      isActive: true,
      detail: pageSizeForm.dimensions.trim() ? { dimensions: pageSizeForm.dimensions.trim() } : undefined,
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
    if (staffForm.password.length < 10) {
      alert('पासवर्ड कम्तीमा १० अक्षरको हुनुपर्दछ');
      return;
    }
    createStaffMutation.mutate({
      accountCode: staffForm.accountCode.trim() || undefined,
      username: staffForm.username.trim().toLowerCase() || undefined,
      password: staffForm.password,
      nameNepali: staffForm.nameNepali.trim(),
      phone: staffForm.phone.trim(),
      email: staffForm.email.trim() || undefined,
      departmentId: staffForm.departmentId || undefined,
      roleId: staffForm.roleId || undefined,
      designationNepali: staffForm.designationNepali.trim() || undefined,
    });
  };

  // Edit Staff State & Mutation
  const [editingStaff, setEditingStaff] = useState<Employee | null>(null);
  const [editStaffForm, setEditStaffForm] = useState({
    accountCode: '',
    username: '',
    nameNepali: '',
    phone: '',
    email: '',
    departmentId: '',
    designationNepali: '',
    roleId: '',
  });

  const updateStaffMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Employee> }) => api.updateEmployee(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      setEditingStaff(null);
    },
  });

  // Change Staff Password State & Mutation
  const [changePasswordStaff, setChangePasswordStaff] = useState<Employee | null>(null);
  const [staffNewPassword, setStaffNewPassword] = useState('');

  const changeStaffPasswordMutation = useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) => api.updateEmployee(id, { password }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      setChangePasswordStaff(null);
      setStaffNewPassword('');
    },
  });

  // Delete Staff Mutation
  const deleteStaffMutation = useMutation({
    mutationFn: (id: string) => api.deleteEmployee(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
  });

  const handleUpdateStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff || !editStaffForm.nameNepali.trim()) return;
    updateStaffMutation.mutate({
      id: editingStaff.id,
      data: {
        accountCode: editStaffForm.accountCode.trim() || undefined,
        username: editStaffForm.username.trim().toLowerCase() || undefined,
        nameNepali: editStaffForm.nameNepali.trim(),
        phone: editStaffForm.phone.trim(),
        email: editStaffForm.email.trim() || undefined,
        departmentId: editStaffForm.departmentId || undefined,
        roleId: editStaffForm.roleId || undefined,
        designationNepali: editStaffForm.designationNepali.trim() || undefined,
      },
    });
  };

  const handleChangeStaffPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!changePasswordStaff) return;
    if (staffNewPassword.length < 10) {
      alert('नयाँ पासवर्ड कम्तीमा १० अक्षरको हुनुपर्दछ');
      return;
    }
    changeStaffPasswordMutation.mutate({
      id: changePasswordStaff.id,
      password: staffNewPassword,
    });
  };

  if (!section && urlTab === 'items') return <Navigate to="/items" replace />;
  if (!section && urlTab === 'staff') return <Navigate to="/employees" replace />;
  if (!section && urlTab === 'permissions') return <Navigate to="/permissions" replace />;
  return (
    <div className="space-y-6">
      {!embedded && (
        <PageHeader
          title={
            section === 'staff'
              ? t.setup.tabs.staff
              : section === 'permissions'
              ? t.rearrangement.permissions
              : section === 'page-sizes'
              ? 'कागज / पेज साइज व्यवस्थापन'
              : section === 'company-info'
              ? 'कम्पनी विवरण तथा मेटाडाटा'
              : t.setup.title
          }
          subtitle={
            section === 'staff'
              ? t.rearrangement.employeeSubtitle
              : section === 'permissions'
              ? t.rearrangement.permissionSubtitle
              : section === 'page-sizes'
              ? 'कागजको तयारी तथा फूल सिट साइजहरूको सूची र व्यवस्थापन'
              : section === 'company-info'
              ? 'छापाखानाको आधारभूत विवरण, स्थायी लेखा नं. तथा चलानी नम्बर ढाँचा व्यवस्थापन'
              : t.setup.subtitle
          }
        />
      )}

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

      {!section && (
        <div className="flex border-b border-stone-200 gap-2 overflow-x-auto">
          {(['finishing', 'machines', 'units', 'page-sizes', 'company-info', 'clients'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => handleTabChange(tab)}
              className={
                activeTab === tab
                  ? 'px-4 py-3 border-b-2 border-stone-900 font-bold text-stone-900'
                  : 'px-4 py-3 text-stone-500 hover:text-stone-900'
              }
            >
              {tab === 'page-sizes'
                ? 'कागज / पेज साइज'
                : tab === 'company-info'
                ? 'कम्पनी विवरण (Metadata)'
                : t.setup.tabs[tab]}
            </button>
          ))}
        </div>
      )}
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
          {loadingFinishings ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-stone-600" />
            </div>
          ) : filteredFinishings.length === 0 ? (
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
            <div className="overflow-x-auto rounded-none border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider font-semibold border-b border-slate-200">
                  <tr className="normal-case">
                    <td colSpan={isAdmin ? 6 : 5} className="p-0 bg-white border-b border-slate-200">
                      <TableToolbar
                        search={finishingSearch}
                        setSearch={setFinishingSearch}
                        placeholder="फिनिसिङ प्रक्रिया, स्लग वा कोड खोज्नुहोस्..."
                        action={
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={!isAdmin}
                            onClick={() => setIsFinishingModalOpen(true)}
                            icon={<PlusCircle size={15} />}
                          >
                            {t.setup.finishing.newFinishing}
                          </Button>
                        }
                      />
                    </td>
                  </tr>
                  <tr>
                    <th className="py-3 px-4">क्रम</th>
                    <th className="py-3 px-4">{t.setup.finishing.title}</th>
                    <th className="py-3 px-4">युनिक कोड (ID)</th>
                    <th className="py-3 px-4">स्लग (Slug)</th>
                    <th className="py-3 px-4 text-center">{t.common.status}</th>
                    {isAdmin && <th className="py-3 px-4 text-center">{t.common.action}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredFinishings.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-500">
                        #{toNepaliDigits(f.orderby || 1)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          <span className="p-1 rounded bg-purple-50 text-purple-600 border border-purple-200">
                            <Scissors size={14} />
                          </span>
                          <span>{f.title}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-none border border-teal-200">
                          {f.uniqueIdentifier}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                          {f.slug}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge variant={f.isActive ? 'emerald' : 'slate'}>
                          {f.isActive ? 'सक्रिय' : 'निष्क्रिय'}
                        </Badge>
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() =>
                                toggleFinishingMutation.mutate({
                                  id: f.id,
                                  isActive: !f.isActive,
                                })
                              }
                              title={f.isActive ? 'निष्क्रिय बनाउनुहोस्' : 'सक्रिय बनाउनुहोस्'}
                              className={`p-1.5 rounded-none border transition-colors ${
                                f.isActive
                                  ? 'border-amber-200 text-amber-600 hover:bg-amber-50'
                                  : 'border-teal-200 text-teal-600 hover:bg-teal-50'
                              }`}
                            >
                              {f.isActive ? (
                                <XCircle className="w-3.5 h-3.5" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              onClick={() => setConfirmation({
                                title: 'प्रक्रिया हटाउनुहोस्',
                                description: `के तपाईं '${f.title}' प्रक्रिया हटाउन निश्चित हुनुहुन्छ?`,
                                confirmLabel: 'प्रक्रिया हटाउनुहोस्',
                                action: () => deleteFinishingMutation.mutate(f.id),
                              })}
                              title="मेटाउनुहोस्"
                              className="p-1.5 rounded-none border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors"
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
      {/* TAB 3: PRODUCTION MACHINES (मेशिन प्रविष्टि)                   */}
      {/* ============================================================= */}
      {activeTab === 'machines' && (
        <div className="space-y-4">
          {loadingMachines ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-stone-600" />
            </div>
          ) : filteredMachines.length === 0 ? (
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
            <div className="overflow-x-auto rounded-none border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider font-semibold border-b border-slate-200">
                  <tr className="normal-case">
                    <td colSpan={isAdmin ? 8 : 7} className="p-0 bg-white border-b border-slate-200">
                      <TableToolbar
                        search={machineSearch}
                        setSearch={setMachineSearch}
                        placeholder="मेसिनको नाम, मोडल वा कोड खोज्नुहोस्..."
                        action={
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={!isAdmin}
                            onClick={() => setIsMachineModalOpen(true)}
                            icon={<PlusCircle size={15} />}
                          >
                            {t.setup.machines.newMachine}
                          </Button>
                        }
                      />
                    </td>
                  </tr>
                  <tr>
                    <th className="py-3 px-4">क्रम</th>
                    <th className="py-3 px-4">{t.setup.machines.title}</th>
                    <th className="py-3 px-4">मोडल / विवरण</th>
                    <th className="py-3 px-4">मेसिन धनी</th>
                    <th className="py-3 px-4">युनिक कोड (ID)</th>
                    <th className="py-3 px-4">स्लग (Slug)</th>
                    <th className="py-3 px-4 text-center">{t.common.status}</th>
                    {isAdmin && <th className="py-3 px-4 text-center">{t.common.action}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredMachines.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-500">
                        #{toNepaliDigits(m.orderby || 1)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          <span className="p-1 rounded bg-teal-50 text-teal-600 border border-teal-200">
                            <Printer size={14} />
                          </span>
                          <span>{m.title}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-mono">
                        {m.detail?.model || '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-800 font-semibold">
                        {m.detail?.ownerName || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-none border border-teal-200">
                          {m.uniqueIdentifier}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                          {m.slug}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge variant={m.isActive ? 'emerald' : 'slate'}>
                          {m.isActive ? t.setup.machines.active : t.setup.machines.inactive}
                        </Badge>
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() =>
                                toggleMachineMutation.mutate({
                                  id: m.id,
                                  isActive: !m.isActive,
                                })
                              }
                              title={m.isActive ? 'निष्क्रिय बनाउनुहोस्' : 'सक्रिय बनाउनुहोस्'}
                              className={`p-1.5 rounded-none border transition-colors ${
                                m.isActive
                                  ? 'border-amber-200 text-amber-600 hover:bg-amber-50'
                                  : 'border-teal-200 text-teal-600 hover:bg-teal-50'
                              }`}
                            >
                              {m.isActive ? (
                                <XCircle className="w-3.5 h-3.5" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              onClick={() => setConfirmation({
                                title: 'मेसिन हटाउनुहोस्',
                                description: `के तपाईं '${m.title}' मेसिन हटाउन निश्चित हुनुहुन्छ?`,
                                confirmLabel: 'मेसिन हटाउनुहोस्',
                                action: () => deleteMachineMutation.mutate(m.id),
                              })}
                              title="मेटाउनुहोस्"
                              className="p-1.5 rounded-none border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors"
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
      {/* TAB 4: MEASUREMENT UNITS (मापन एकाइहरू)                         */}
      {/* ============================================================= */}
      {activeTab === 'units' && (
        <div className="space-y-4">
          {loadingUnits ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-stone-600" />
            </div>
          ) : filteredUnits.length === 0 ? (
            <Card className="text-center py-16 text-slate-500">
              <Ruler className="w-10 h-10 mx-auto mb-2 text-slate-400 opacity-60" />
              <p className="text-sm font-semibold">कुनै मापन एकाइ फेला परेन।</p>
              {isAdmin && (
                <Button
                  variant="outline"
                  icon={<PlusCircle size={18} />}
                  onClick={() => setIsUnitModalOpen(true)}
                  className="mt-4"
                >
                  पहिलो एकाइ थप्नुहोस्
                </Button>
              )}
            </Card>
          ) : (
            <div className="overflow-x-auto rounded-none border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider font-semibold border-b border-slate-200">
                  <tr className="normal-case">
                    <td colSpan={isAdmin ? 6 : 5} className="p-0 bg-white border-b border-slate-200">
                      <TableToolbar
                        search={unitSearch}
                        setSearch={setUnitSearch}
                        placeholder="मापन एकाइ, स्लग वा कोड खोज्नुहोस्..."
                        action={
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={!isAdmin}
                            onClick={() => setIsUnitModalOpen(true)}
                            icon={<PlusCircle size={15} />}
                          >
                            {t.setup.units.newUnit}
                          </Button>
                        }
                      />
                    </td>
                  </tr>
                  <tr>
                    <th className="py-3 px-4">क्रम</th>
                    <th className="py-3 px-4">{t.setup.units.name}</th>
                    <th className="py-3 px-4">{t.setup.units.abbreviation} (Slug / संकेत)</th>
                    <th className="py-3 px-4">युनिक कोड (ID)</th>
                    <th className="py-3 px-4 text-center">{t.common.status}</th>
                    {isAdmin && <th className="py-3 px-4 text-center">{t.common.action}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredUnits.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-500">
                        #{toNepaliDigits(u.orderby || 1)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          <span className="p-1 rounded bg-blue-50 text-blue-600 border border-blue-200">
                            <Ruler size={14} />
                          </span>
                          <span>{u.title}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <Badge variant="slate">{u.slug}</Badge>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-none border border-teal-200">
                          {u.uniqueIdentifier}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge variant={u.isActive ? 'emerald' : 'slate'}>
                          {u.isActive ? 'सक्रिय' : 'निष्क्रिय'}
                        </Badge>
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() =>
                                toggleUnitMutation.mutate({
                                  id: u.id,
                                  isActive: !u.isActive,
                                })
                              }
                              title={u.isActive ? 'निष्क्रिय बनाउनुहोस्' : 'सक्रिय बनाउनुहोस्'}
                              className={`p-1.5 rounded-none border transition-colors ${
                                u.isActive
                                  ? 'border-amber-200 text-amber-600 hover:bg-amber-50'
                                  : 'border-teal-200 text-teal-600 hover:bg-teal-50'
                              }`}
                            >
                              {u.isActive ? (
                                <XCircle className="w-3.5 h-3.5" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              onClick={() => setConfirmation({
                                title: 'एकाइ हटाउनुहोस्',
                                description: `के तपाईं '${u.title}' एकाइ हटाउन निश्चित हुनुहुन्छ?`,
                                confirmLabel: 'एकाइ हटाउनुहोस्',
                                action: () => deleteUnitMutation.mutate(u.id),
                              })}
                              title="मेटाउनुहोस्"
                              className="p-1.5 rounded-none border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors"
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
      {/* TAB 4.5: PAGE SIZES (कागज / पेज साइजहरू)                         */}
      {/* ============================================================= */}
      {activeTab === 'page-sizes' && (
        <div className="space-y-4">
          {loadingPageSizes ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-stone-600" />
            </div>
          ) : filteredPageSizes.length === 0 ? (
            <Card className="text-center py-16 text-slate-500">
              <FileText className="w-10 h-10 mx-auto mb-2 text-slate-400 opacity-60" />
              <p className="text-sm font-semibold">कुनै पेज साइज फेला परेन।</p>
              {isAdmin && (
                <Button
                  variant="outline"
                  icon={<PlusCircle size={18} />}
                  onClick={() => setIsPageSizeModalOpen(true)}
                  className="mt-4"
                >
                  नयाँ पेज साइज थप्नुहोस्
                </Button>
              )}
            </Card>
          ) : (
            <div className="overflow-x-auto rounded-none border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider font-semibold border-b border-slate-200">
                  <tr className="normal-case">
                    <td colSpan={isAdmin ? 8 : 7} className="p-0 bg-white border-b border-slate-200">
                      <TableToolbar
                        search={pageSizeSearch}
                        setSearch={setPageSizeSearch}
                        placeholder="पेज साइजको नाम, नाप वा कोड खोज्नुहोस्..."
                        action={
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={!isAdmin}
                            onClick={() => setIsPageSizeModalOpen(true)}
                            icon={<PlusCircle size={15} />}
                          >
                            नयाँ पेज साइज थप्नुहोस्
                          </Button>
                        }
                      />
                    </td>
                  </tr>
                  <tr>
                    <th className="py-3 px-4">क्रम</th>
                    <th className="py-3 px-4">साइजको नाम</th>
                    <th className="py-3 px-4">आयाम / नाप (Dimensions)</th>
                    <th className="py-3 px-4">स्लग (Slug)</th>
                    <th className="py-3 px-4">युनिक कोड (ID)</th>
                    <th className="py-3 px-4 text-center">{t.common.status}</th>
                    {isAdmin && <th className="py-3 px-4 text-center">{t.common.action}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredPageSizes.map((ps) => {
                    const dims = typeof ps.detail === 'object' && ps.detail?.dimensions ? String(ps.detail.dimensions) : '—';
                    return (
                      <tr key={ps.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-500">
                          #{toNepaliDigits(ps.orderby || 1)}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          <div className="flex items-center gap-2">
                            <span className="p-1 rounded bg-amber-50 text-amber-700 border border-amber-200">
                              <FileText size={14} />
                            </span>
                            <span>{ps.title}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-stone-700">
                          <Badge variant="blue">{dims}</Badge>
                        </td>
                        <td className="py-3 px-4 font-mono">
                          <Badge variant="slate">{ps.slug}</Badge>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1 font-mono font-bold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-none border border-teal-200">
                            {ps.uniqueIdentifier}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <Badge variant={ps.isActive ? 'emerald' : 'slate'}>
                            {ps.isActive ? 'सक्रिय' : 'निष्क्रिय'}
                          </Badge>
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() =>
                                  togglePageSizeMutation.mutate({
                                    id: ps.id,
                                    isActive: !ps.isActive,
                                  })
                                }
                                title={ps.isActive ? 'निष्क्रिय बनाउनुहोस्' : 'सक्रिय बनाउनुहोस्'}
                                className={`p-1.5 rounded-none border transition-colors ${
                                  ps.isActive
                                    ? 'border-amber-200 text-amber-600 hover:bg-amber-50'
                                    : 'border-teal-200 text-teal-600 hover:bg-teal-50'
                                }`}
                              >
                                {ps.isActive ? (
                                  <XCircle className="w-3.5 h-3.5" />
                                ) : (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                onClick={() =>
                                  setConfirmation({
                                    title: 'पेज साइज हटाउनुहोस्',
                                    description: `के तपाईं '${ps.title}' पेज साइज हटाउन निश्चित हुनुहुन्छ?`,
                                    confirmLabel: 'पेज साइज हटाउनुहोस्',
                                    action: () => deletePageSizeMutation.mutate(ps.id),
                                  })
                                }
                                title="मेटाउनुहोस्"
                                className="p-1.5 rounded-none border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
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
      {/* TAB: COMPANY INFO & METADATA (कम्पनी विवरण तथा मेटाडाटा)       */}
      {/* ============================================================= */}
      {activeTab === 'company-info' && (
        <CompanyInfoTab isAdmin={isAdmin} />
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
                  <tr className="normal-case"><td colSpan={isAdmin ? 8 : 7} className="p-0 bg-white border-b border-slate-200"><TableToolbar search={staffSearch} setSearch={setStaffSearch} placeholder="कर्मचारी कोड, नाम, भूमिका वा फोन खोज्नुहोस्..." filters={<select value={staffDepartmentFilter} onChange={event => setStaffDepartmentFilter(event.target.value)} className="h-6 bg-transparent text-xs focus:outline-none"><option value="all">सबै विभाग</option>{departments.map(department => <option key={department.id} value={department.id}>{department.nameNepali}</option>)}</select>} action={<Button size="sm" variant="primary" disabled={!isAdmin} onClick={() => setIsStaffModalOpen(true)} icon={<PlusCircle size={15} />}>{t.setup.staff.newStaff}</Button>} /></td></tr>
                  <tr>
                    <th className="py-3 px-4">{t.setup.staff.code}</th>
                    <th className="py-3 px-4">{t.rearrangement.accountCode}</th>
                    <th className="py-3 px-4">{t.setup.staff.name}</th>
                    <th className="py-3 px-4">{t.setup.staff.department}</th>
                    <th className="py-3 px-4">{t.setup.staff.role}</th>
                    <th className="py-3 px-4">{t.setup.staff.designation}</th>
                    <th className="py-3 px-4">{t.setup.staff.phone}</th>
                    {isAdmin && <th className="py-3 px-4 text-center">{t.common.action}</th>}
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
                      {isAdmin && (
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => {
                                setChangePasswordStaff(emp);
                                setStaffNewPassword('');
                              }}
                              title="पासवर्ड परिवर्तन गर्नुहोस्"
                              className="p-1.5 rounded-none border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                setEditingStaff(emp);
                                setEditStaffForm({
                                  accountCode: emp.accountCode || '',
                                  username: emp.username || '',
                                  nameNepali: emp.nameNepali || '',
                                  phone: emp.phone || '',
                                  email: emp.email || '',
                                  departmentId: emp.departmentId || '',
                                  designationNepali: emp.designationNepali || '',
                                  roleId: emp.roleId || '',
                                });
                              }}
                              title="सम्पादन गर्नुहोस्"
                              className="p-1.5 rounded-none border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setConfirmation({
                                title: 'कर्मचारी हटाउनुहोस्',
                                description: `के तपाईं '${emp.nameNepali}' लाई कर्मचारी सूचीबाट हटाउन निश्चित हुनुहुन्छ?`,
                                confirmLabel: 'कर्मचारी हटाउनुहोस्',
                                action: () => deleteStaffMutation.mutate(emp.id),
                              })}
                              title="मेटाउनुहोस्"
                              className="p-1.5 rounded-none border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors"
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
                <span>व्यवस्थापक (Admin) सँग प्रणालीका सम्पूर्ण अधिकारहरू सुरक्षित रहन्छन्। लेखापाल (Accountant) लाई बिल थप्ने अनुमति दिइएको छ।</span>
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
                                  disabled={r.key === 'admin'}
                                  aria-label={`${r.label}: ${perm.label}`}
                                  title={r.key === 'admin' ? 'Admin permissions are fixed' : undefined}
                                  className={`inline-flex items-center justify-center w-7 h-7 rounded-none transition-all ${
                                    isChecked
                                      ? `bg-stone-900 text-white shadow-xs ring-2 ring-stone-900/15 ${r.key === 'admin' ? '' : 'hover:bg-stone-800'}`
                                      : `bg-stone-100 text-stone-300 border border-stone-200 ${r.key === 'admin' ? '' : 'hover:bg-stone-200 hover:text-stone-500'}`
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

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              मेसिन धनी (Machine Owner)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={machineForm.ownerId}
                onChange={(e) => {
                  const empId = e.target.value;
                  const emp = employees.find((item) => item.id === empId);
                  setMachineForm({
                    ...machineForm,
                    ownerId: empId,
                    ownerName: emp ? emp.nameNepali : machineForm.ownerName,
                  });
                }}
                className="w-full px-3 py-2 text-xs border border-slate-300 bg-white text-slate-800 focus:outline-none focus:border-slate-900"
              >
                <option value="">-- कर्मचारीबाट छान्नुहोस् (ऐच्छिक) --</option>
                {employees.filter((emp) => emp.isActive).map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.nameNepali} ({emp.designationNepali || emp.role})
                  </option>
                ))}
              </select>
              <Input
                value={machineForm.ownerName}
                onChange={(e) =>
                  setMachineForm({ ...machineForm, ownerName: e.target.value, ownerId: '' })
                }
                placeholder="वा मेसिन धनीको नाम टाइप गर्नुहोस्"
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
      {/* MODAL: ADD MEASUREMENT UNIT (मापन एकाइ थप्नुहोस्)             */}
      {/* ============================================================= */}
      <Modal
        isOpen={isUnitModalOpen}
        onClose={() => setIsUnitModalOpen(false)}
        title={t.setup.units.newUnit}
      >
        <form onSubmit={handleCreateUnit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.setup.units.name} *
            </label>
            <Input
              required
              value={unitForm.title}
              onChange={(e) => setUnitForm({ ...unitForm, title: e.target.value })}
              placeholder={t.setup.units.namePlaceholder}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.setup.units.abbreviation} (Slug / संकेत) *
              </label>
              <Input
                required
                value={unitForm.slug}
                onChange={(e) => setUnitForm({ ...unitForm, slug: e.target.value })}
                placeholder="उदा. ream, pcs, kg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                युनिक कोड (Unique Identifier)
              </label>
              <Input
                value={unitForm.uniqueIdentifier}
                onChange={(e) =>
                  setUnitForm({ ...unitForm, uniqueIdentifier: e.target.value })
                }
                placeholder="उदा. unit_ream"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              क्रम (Orderby)
            </label>
            <Input
              type="number"
              value={unitForm.orderby}
              onChange={(e) =>
                setUnitForm({ ...unitForm, orderby: Number(e.target.value) })
              }
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsUnitModalOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={createUnitMutation.isPending}
            >
              {createUnitMutation.isPending ? t.common.loading : t.common.save}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ============================================================= */}
      {/* MODAL 3.5: ADD PAGE SIZE (नयाँ कागज / पेज साइज दर्ता)         */}
      {/* ============================================================= */}
      <Modal
        isOpen={isPageSizeModalOpen}
        onClose={() => setIsPageSizeModalOpen(false)}
        title="नयाँ कागज / पेज साइज दर्ता"
      >
        <form onSubmit={handleCreatePageSize} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              साइजको नाम *
            </label>
            <Input
              required
              value={pageSizeForm.title}
              onChange={(e) => setPageSizeForm({ ...pageSizeForm, title: e.target.value })}
              placeholder="उदा: A4, 1/4 डेमी, 12x18 in"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              आयाम / नाप (Dimensions)
            </label>
            <Input
              value={pageSizeForm.dimensions}
              onChange={(e) => setPageSizeForm({ ...pageSizeForm, dimensions: e.target.value })}
              placeholder="उदा: 210 x 297 mm, 17.5 x 22 in"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                स्लग (Slug / संकेत)
              </label>
              <Input
                value={pageSizeForm.slug}
                onChange={(e) => setPageSizeForm({ ...pageSizeForm, slug: e.target.value })}
                placeholder="उदा: a4, 1-4-demmi"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                युनिक कोड (Unique Identifier)
              </label>
              <Input
                value={pageSizeForm.uniqueIdentifier}
                onChange={(e) =>
                  setPageSizeForm({ ...pageSizeForm, uniqueIdentifier: e.target.value })
                }
                placeholder="उदा: size_a4"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              क्रम (Orderby)
            </label>
            <Input
              type="number"
              value={pageSizeForm.orderby}
              onChange={(e) =>
                setPageSizeForm({ ...pageSizeForm, orderby: Number(e.target.value) })
              }
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsPageSizeModalOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={createPageSizeMutation.isPending}
            >
              {createPageSizeMutation.isPending ? t.common.loading : t.common.save}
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
          <Input
            label={t.rearrangement.accountCode}
            value={staffForm.accountCode}
            maxLength={100}
            onChange={(e) => setStaffForm({ ...staffForm, accountCode: e.target.value })}
            placeholder="उदा. ACC-EMP-01"
          />
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                पासवर्ड *
              </label>
              <Input
                required
                type="password"
                minLength={10}
                value={staffForm.password}
                onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                placeholder="कम्तीमा १० अक्षर"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">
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
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.setup.staff.designation} *
            </label>
            <Input
              required
              value={staffForm.designationNepali}
              onChange={(e) => setStaffForm({ ...staffForm, designationNepali: e.target.value })}
              placeholder="उदा. वरिष्ठ अफसेट अपरेटर"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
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

      {/* ============================================================= */}
      {/* MODAL: EDIT STAFF / EMPLOYEE (ADMIN ONLY)                     */}
      {/* ============================================================= */}
      <Modal
        isOpen={!!editingStaff}
        onClose={() => setEditingStaff(null)}
        title="कर्मचारी विवरण सम्पादन गर्नुहोस्"
      >
        <form onSubmit={handleUpdateStaff} className="space-y-3.5">
          <Input
            label={t.rearrangement.accountCode}
            value={editStaffForm.accountCode}
            maxLength={100}
            onChange={(e) => setEditStaffForm({ ...editStaffForm, accountCode: e.target.value })}
            placeholder="उदा. ACC-EMP-01"
          />
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.setup.staff.name} *
            </label>
            <Input
              required
              value={editStaffForm.nameNepali}
              onChange={(e) => setEditStaffForm({ ...editStaffForm, nameNepali: e.target.value })}
              placeholder="उदा. दीपक महर्जन"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                प्रयोगकर्ता नाम (Username)
              </label>
              <Input
                value={editStaffForm.username}
                onChange={(e) => setEditStaffForm({ ...editStaffForm, username: e.target.value })}
                placeholder="उदा. deepak"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.setup.staff.phone} *
              </label>
              <Input
                required
                value={editStaffForm.phone}
                onChange={(e) => setEditStaffForm({ ...editStaffForm, phone: e.target.value })}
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
              value={editStaffForm.email}
              onChange={(e) => setEditStaffForm({ ...editStaffForm, email: e.target.value })}
              placeholder="staff@printflow.local"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.setup.staff.department}
              </label>
              <Select
                value={editStaffForm.departmentId}
                onChange={(e) => setEditStaffForm({ ...editStaffForm, departmentId: e.target.value })}
                options={[
                  { value: '', label: 'विभाग छान्नुहोस्' },
                  ...departments.map((d) => ({ value: d.id, label: d.nameNepali })),
                ]}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.setup.staff.role}
              </label>
              <Select
                value={editStaffForm.roleId}
                onChange={(e) => setEditStaffForm({ ...editStaffForm, roleId: e.target.value })}
                options={[
                  { value: '', label: 'भूमिका छान्नुहोस्' },
                  ...roles.map((role) => ({ value: role.id, label: `${role.nameNepali} (${role.code})` })),
                ]}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {t.setup.staff.designation}
            </label>
            <Input
              value={editStaffForm.designationNepali}
              onChange={(e) => setEditStaffForm({ ...editStaffForm, designationNepali: e.target.value })}
              placeholder="उदा. वरिष्ठ अफसेट अपरेटर"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingStaff(null)}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={updateStaffMutation.isPending}
            >
              {updateStaffMutation.isPending ? t.common.loading : t.common.save}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ============================================================= */}
      {/* MODAL: CHANGE STAFF PASSWORD (ADMIN ONLY)                     */}
      {/* ============================================================= */}
      <Modal
        isOpen={!!changePasswordStaff}
        onClose={() => {
          setChangePasswordStaff(null);
          setStaffNewPassword('');
        }}
        title="कर्मचारीको पासवर्ड परिवर्तन"
      >
        <form onSubmit={handleChangeStaffPassword} className="space-y-4">
          <div className="bg-slate-50 p-3 rounded-none border border-slate-200 text-xs text-slate-700">
            कर्मचारी: <strong>{changePasswordStaff?.nameNepali}</strong> ({changePasswordStaff?.employeeCode})
            {changePasswordStaff?.username && <span> - @{changePasswordStaff.username}</span>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              नयाँ पासवर्ड *
            </label>
            <Input
              required
              type="password"
              minLength={10}
              value={staffNewPassword}
              onChange={(e) => setStaffNewPassword(e.target.value)}
              placeholder="कम्तीमा १० अक्षरको नयाँ पासवर्ड"
            />
            <p className="text-[11px] text-slate-500 mt-1">पासवर्ड कम्तीमा १० अक्षर लामो हुनुपर्दछ।</p>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setChangePasswordStaff(null);
                setStaffNewPassword('');
              }}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={changeStaffPasswordMutation.isPending}
            >
              {changeStaffPasswordMutation.isPending ? t.common.loading : 'पासवर्ड बदल्नुहोस्'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!confirmation}
        title={confirmation?.title || ''}
        description={confirmation?.description || ''}
        confirmLabel={confirmation?.confirmLabel || 'जारी राख्नुहोस्'}
        isPending={deleteItemMutation.isPending || deleteFinishingMutation.isPending || deleteMachineMutation.isPending || deleteUnitMutation.isPending || deleteStaffMutation.isPending || resetPermissionsMutation.isPending}
        onClose={() => setConfirmation(null)}
        onConfirm={() => {
          confirmation?.action();
          setConfirmation(null);
        }}
      />
    </div>
  );
};
