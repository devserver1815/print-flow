import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Pencil, PlusCircle, ShieldCheck, Trash2 } from 'lucide-react';
import { api, Department, Role } from '../../services/api';
import { PageHeader } from '../../components/PageHeader';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Select } from '../../components/Select';

type DepartmentForm = Pick<Department, 'code' | 'nameNepali' | 'color'>;
type RoleForm = Pick<Role, 'code' | 'nameNepali' | 'nameEnglish' | 'departmentId' | 'description'>;
const blankDepartment: DepartmentForm = { code: '', nameNepali: '', color: '#0d9488' };
const blankRole: RoleForm = { code: '', nameNepali: '', nameEnglish: '', departmentId: '', description: '' };

export function OrganizationPage() {
  const queryClient = useQueryClient();
  const [departmentOpen, setDepartmentOpen] = useState(false); const [roleOpen, setRoleOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null); const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [confirmation, setConfirmation] = useState<{ title: string; description: string; action: () => void } | null>(null);
  const [department, setDepartment] = useState<DepartmentForm>(blankDepartment); const [role, setRole] = useState<RoleForm>(blankRole);
  const { data: departments = [], isLoading: loadingDepartments } = useQuery({ queryKey: ['departments'], queryFn: api.getDepartments });
  const { data: roles = [], isLoading: loadingRoles } = useQuery({ queryKey: ['roles'], queryFn: api.getRoles });
  const refresh = () => { queryClient.invalidateQueries({ queryKey: ['departments'] }); queryClient.invalidateQueries({ queryKey: ['roles'] }); queryClient.invalidateQueries({ queryKey: ['employees'] }); };
  const saveDepartment = useMutation({ mutationFn: () => editingDepartment ? api.updateDepartment(editingDepartment.id, department) : api.createDepartment(department), onSuccess: () => { refresh(); closeDepartment(); } });
  const saveRole = useMutation({ mutationFn: () => editingRole ? api.updateRole(editingRole.id, role) : api.createRole(role), onSuccess: () => { refresh(); closeRole(); } });
  const deleteDepartment = useMutation({ mutationFn: api.deleteDepartment, onSuccess: refresh }); const deleteRole = useMutation({ mutationFn: api.deleteRole, onSuccess: refresh });
  const closeDepartment = () => { setDepartmentOpen(false); setEditingDepartment(null); setDepartment(blankDepartment); };
  const closeRole = () => { setRoleOpen(false); setEditingRole(null); setRole(blankRole); };
  const openDepartment = (item?: Department) => { setEditingDepartment(item || null); setDepartment(item ? { code: item.code, nameNepali: item.nameNepali, color: item.color } : blankDepartment); setDepartmentOpen(true); };
  const openRole = (item?: Role) => { setEditingRole(item || null); setRole(item ? { code: item.code, nameNepali: item.nameNepali, nameEnglish: item.nameEnglish, departmentId: item.departmentId || '', description: item.description || '' } : blankRole); setRoleOpen(true); };
  const askDelete = (kind: string, action: () => void) => setConfirmation({ title: `${kind} निष्क्रिय गर्नुहोस्`, description: `${kind} हटाउँदा निष्क्रिय हुनेछ। जारी राख्ने?`, action });
  return <div className="space-y-5">
    <PageHeader title="विभाग तथा भूमिका" subtitle="विभाग र कर्मचारी भूमिकाको केन्द्रीय सूची व्यवस्थापन" />
    <div className="grid gap-5 xl:grid-cols-2">
      <Card title="विभागहरू" subtitle="कर्मचारी र उत्पादन कार्यप्रवाहका विभाग" action={<Button variant="outline" size="sm" icon={<Building2 size={15} />} onClick={() => openDepartment()}>विभाग थप्नुहोस्</Button>}>
        <table className="w-full text-left text-xs"><thead className="bg-stone-100"><tr><th className="p-3">कोड</th><th className="p-3">विभाग</th><th className="p-3">स्थिति</th><th className="p-3 text-right">कार्य</th></tr></thead><tbody>{loadingDepartments ? <tr><td colSpan={4} className="p-5">लोड हुँदैछ...</td></tr> : departments.map(item => <tr key={item.id} className="border-b border-stone-200"><td className="p-3 font-mono">{item.code}</td><td className="p-3 font-bold">{item.nameNepali}</td><td className="p-3">{item.isActive ? 'सक्रिय' : 'निष्क्रिय'}</td><td className="p-3"><div className="flex justify-end gap-1"><button aria-label="विभाग सम्पादन" title="सम्पादन" onClick={() => openDepartment(item)} className="p-1.5 hover:bg-stone-200"><Pencil size={14} /></button><button aria-label="विभाग हटाउनुहोस्" title="हटाउनुहोस्" onClick={() => askDelete('विभाग', () => deleteDepartment.mutate(item.id))} className="p-1.5 text-rose-700 hover:bg-rose-50"><Trash2 size={14} /></button></div></td></tr>)}</tbody></table>
      </Card>
      <Card title="भूमिकाहरू" subtitle="कर्मचारीलाई भूमिका छान्दा यही सूची प्रयोग हुन्छ" action={<Button variant="primary" size="sm" icon={<PlusCircle size={15} />} onClick={() => openRole()}>भूमिका थप्नुहोस्</Button>}>
        <table className="w-full text-left text-xs"><thead className="bg-stone-100"><tr><th className="p-3">कोड</th><th className="p-3">भूमिका</th><th className="p-3">विभाग</th><th className="p-3 text-right">कार्य</th></tr></thead><tbody>{loadingRoles ? <tr><td colSpan={4} className="p-5">लोड हुँदैछ...</td></tr> : roles.map(item => <tr key={item.id} className="border-b border-stone-200"><td className="p-3 font-mono">{item.code}</td><td className="p-3"><strong>{item.nameNepali}</strong><span className="block text-stone-500">{item.nameEnglish}</span></td><td className="p-3">{item.departmentRecord?.nameNepali || departments.find(department => department.id === item.departmentId)?.nameNepali || '—'}</td><td className="p-3"><div className="flex justify-end gap-1"><button aria-label="भूमिका सम्पादन" title="सम्पादन" onClick={() => openRole(item)} className="p-1.5 hover:bg-stone-200"><Pencil size={14} /></button><button aria-label="भूमिका हटाउनुहोस्" title="हटाउनुहोस्" onClick={() => askDelete('भूमिका', () => deleteRole.mutate(item.id))} className="p-1.5 text-rose-700 hover:bg-rose-50"><Trash2 size={14} /></button></div></td></tr>)}</tbody></table>
      </Card>
    </div>
    <Modal isOpen={departmentOpen} onClose={closeDepartment} title={editingDepartment ? 'विभाग सम्पादन' : 'नयाँ विभाग'}><form className="space-y-3" onSubmit={event => { event.preventDefault(); saveDepartment.mutate(); }}><Input required label="विभाग कोड" value={department.code} onChange={event => setDepartment({ ...department, code: event.target.value })} /><Input required label="विभागको नाम" value={department.nameNepali} onChange={event => setDepartment({ ...department, nameNepali: event.target.value })} /><Input label="रङ कोड" value={department.color} onChange={event => setDepartment({ ...department, color: event.target.value })} /><Button type="submit" disabled={saveDepartment.isPending}>सुरक्षित गर्नुहोस्</Button>{saveDepartment.isError && <p role="alert">{saveDepartment.error.message}</p>}</form></Modal>
    <Modal isOpen={roleOpen} onClose={closeRole} title={editingRole ? 'भूमिका सम्पादन' : 'नयाँ भूमिका'}><form className="space-y-3" onSubmit={event => { event.preventDefault(); saveRole.mutate(); }}><Input required label="भूमिका कोड" value={role.code} onChange={event => setRole({ ...role, code: event.target.value })} /><Input required label="भूमिकाको नाम" value={role.nameNepali} onChange={event => setRole({ ...role, nameNepali: event.target.value })} /><Input required label="अंग्रेजी नाम" value={role.nameEnglish} onChange={event => setRole({ ...role, nameEnglish: event.target.value })} /><Select label="विभाग" value={role.departmentId || ''} onChange={event => setRole({ ...role, departmentId: event.target.value })} options={[{ value: '', label: 'विभाग नतोकिएको' }, ...departments.map(item => ({ value: item.id, label: item.nameNepali }))]} /><Input label="विवरण" value={role.description || ''} onChange={event => setRole({ ...role, description: event.target.value })} /><Button type="submit" disabled={saveRole.isPending} icon={<ShieldCheck size={16} />}>सुरक्षित गर्नुहोस्</Button>{saveRole.isError && <p role="alert">{saveRole.error.message}</p>}</form></Modal>
    <ConfirmDialog isOpen={!!confirmation} title={confirmation?.title || ''} description={confirmation?.description || ''} confirmLabel="निष्क्रिय गर्नुहोस्" isPending={deleteDepartment.isPending || deleteRole.isPending} onClose={() => setConfirmation(null)} onConfirm={() => { confirmation?.action(); setConfirmation(null); }} />
  </div>;
}
