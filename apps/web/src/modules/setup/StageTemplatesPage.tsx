import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  GitFork,
  Plus,
  Pencil,
  Trash2,
  ArrowRight,
  MoveUp,
  MoveDown,
  X,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { api, WorkflowTemplate, Department } from '../../services/api';
import { PageHeader } from '../../components/PageHeader';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { TableToolbar } from '../../components/TableToolbar';
import { Badge } from '../../components/Badge';
import { toNepaliDigits } from '../../locales/i18n';

interface StageOrderItem {
  departmentId: string;
}

export const StageTemplatesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<WorkflowTemplate | null>(null);

  // Form states
  const [nameNepali, setNameNepali] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [stages, setStages] = useState<StageOrderItem[]>([]);
  const [deptToAdd, setDeptToAdd] = useState('');
  const [formError, setFormError] = useState('');

  // Confirmation dialog
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const { data: templates = [], isLoading: loadingTemplates } = useQuery({
    queryKey: ['workflow-templates'],
    queryFn: api.getWorkflowTemplates,
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: api.getDepartments,
  });

  const activeDepartments = departments.filter((d) => d.isActive);

  // Mutations
  const createMutation = useMutation({
    mutationFn: (payload: any) => api.createWorkflowTemplate(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-templates'] });
      closeModal();
    },
    onError: (err: any) => setFormError(err.message || 'ढाँचा सिर्जना गर्न सकिएन'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: any }) =>
      api.updateWorkflowTemplate(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-templates'] });
      closeModal();
    },
    onError: (err: any) => setFormError(err.message || 'ढाँचा अद्यावधिक गर्न सकिएन'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteWorkflowTemplate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflow-templates'] });
      setConfirmDeleteId(null);
    },
    onError: (err: any) => alert(err.message || 'ढाँचा हटाउन सकिएन'),
  });

  const openCreateModal = () => {
    setEditingTemplate(null);
    setNameNepali('');
    setCode('');
    setDescription('');
    setIsDefault(false);
    setFormError('');

    // Default to existing common departments if available (design, print, post_print, delivery)
    const initialDeptCodes = ['design', 'print', 'post_print', 'delivery'];
    const initialStages: StageOrderItem[] = [];
    initialDeptCodes.forEach((c) => {
      const match = activeDepartments.find((d) => d.code === c);
      if (match) initialStages.push({ departmentId: match.id });
    });
    setStages(initialStages.length > 0 ? initialStages : activeDepartments.slice(0, 3).map((d) => ({ departmentId: d.id })));
    setDeptToAdd('');
    setIsModalOpen(true);
  };

  const openEditModal = (tpl: WorkflowTemplate) => {
    setEditingTemplate(tpl);
    setNameNepali(tpl.nameNepali);
    setCode(tpl.code);
    setDescription(tpl.description || '');
    setIsDefault(Boolean(tpl.isDefault));
    setFormError('');

    const currentStages: StageOrderItem[] = (tpl.steps || [])
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((s) => ({ departmentId: s.departmentId }));
    setStages(currentStages);
    setDeptToAdd('');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingTemplate(null);
    setFormError('');
  };

  const handleAddDepartment = () => {
    if (!deptToAdd) return;
    if (stages.some((s) => s.departmentId === deptToAdd)) {
      setFormError('यो विभाग कार्यप्रवाहमा पहिल्यै थपिएको छ।');
      return;
    }
    setStages([...stages, { departmentId: deptToAdd }]);
    setDeptToAdd('');
    setFormError('');
  };

  const handleRemoveStage = (index: number) => {
    setStages((prev) => prev.filter((_, i) => i !== index));
    setFormError('');
  };

  const handleRemoveDepartment = (deptId: string) => {
    setStages((prev) => prev.filter((s) => s.departmentId !== deptId));
    setFormError('');
  };

  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    const newStages = [...stages];
    const temp = newStages[index - 1];
    newStages[index - 1] = newStages[index];
    newStages[index] = temp;
    setStages(newStages);
  };

  const handleMoveDown = (index: number) => {
    if (index >= stages.length - 1) return;
    const newStages = [...stages];
    const temp = newStages[index + 1];
    newStages[index + 1] = newStages[index];
    newStages[index] = temp;
    setStages(newStages);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameNepali.trim()) {
      setFormError('ढाँचाको नाम अनिवार्य छ।');
      return;
    }
    if (stages.length === 0) {
      setFormError('कम्तीमा एउटा कार्यप्रवाह विभाग/चरण समावेश गर्नुपर्दछ।');
      return;
    }

    const payload = {
      nameNepali: nameNepali.trim(),
      code: code.trim() || undefined,
      description: description.trim() || undefined,
      isDefault,
      steps: stages.map((s, idx) => ({
        departmentId: s.departmentId,
        sortOrder: idx + 1,
      })),
    };

    if (editingTemplate) {
      updateMutation.mutate({ id: editingTemplate.id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const filteredTemplates = templates.filter((tpl) =>
    `${tpl.nameNepali} ${tpl.code} ${tpl.description || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="कार्यप्रवाह चरण ढाँचाहरू (Workflow Stage Templates)"
        subtitle="अर्डरहरूका लागि उत्पादन विभाग तथा चरणहरूको क्रम र प्राथमिकता व्यवस्थापन"
        action={
          <Button
            variant="primary"
            size="sm"
            onClick={openCreateModal}
            className="flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>नयाँ चरण ढाँचा थप्नुहोस्</span>
          </Button>
        }
      />

      <div className="bg-white border border-stone-200 shadow-xs">
        <TableToolbar
          search={search}
          setSearch={setSearch}
          placeholder="ढाँचाको नाम वा कोड खोज्नुहोस्..."
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-stone-100 border-y border-stone-300 text-stone-700 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3 w-12 text-center">क्र.सं.</th>
                <th className="py-2.5 px-3 min-w-[200px]">ढाँचाको नाम र कोड</th>
                <th className="py-2.5 px-3 min-w-[360px]">उत्पादन चरणहरूको क्रम (Stage Order)</th>
                <th className="py-2.5 px-3 w-28 text-center">स्थिति</th>
                <th className="py-2.5 px-3 w-24 text-right">कार्यहरू</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {loadingTemplates ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-stone-500 italic">
                    ढाँचाहरू लोड हुँदैछ...
                  </td>
                </tr>
              ) : filteredTemplates.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-stone-500">
                    कुनै कार्यप्रवाह चरण ढाँचा भेटिएन।
                  </td>
                </tr>
              ) : (
                filteredTemplates.map((tpl, idx) => {
                  const sortedSteps = [...(tpl.steps || [])].sort(
                    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
                  );
                  return (
                    <tr key={tpl.id} className="hover:bg-stone-50 transition-colors">
                      <td className="py-3 px-3 text-center text-stone-500 font-medium">
                        {toNepaliDigits(idx + 1)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-stone-900">{tpl.nameNepali}</span>
                          {tpl.isDefault && (
                            <span className="text-[9px] bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.2 font-bold">
                              डिफल्ट
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-stone-500 font-mono mt-0.5">{tpl.code}</p>
                        {tpl.description && (
                          <p className="text-[11px] text-stone-600 mt-1 line-clamp-1">{tpl.description}</p>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {sortedSteps.length > 0 ? (
                            sortedSteps.map((step, sIdx) => {
                              const deptName =
                                step.department?.nameNepali ||
                                departments.find((d) => d.id === step.departmentId)?.nameNepali ||
                                'विभाग';
                              return (
                                <React.Fragment key={step.id || sIdx}>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-stone-100 border border-stone-300 text-[11px] font-semibold text-stone-800">
                                    <span className="text-[9px] font-bold text-stone-500">
                                      {toNepaliDigits(sIdx + 1)}.
                                    </span>
                                    {deptName}
                                  </span>
                                  {sIdx < sortedSteps.length - 1 && (
                                    <ArrowRight className="w-3 h-3 text-stone-400 shrink-0" />
                                  )}
                                </React.Fragment>
                              );
                            })
                          ) : (
                            <span className="text-stone-400 italic">चरणहरू तोकिएको छैन</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        {tpl.isActive ? (
                          <Badge variant="teal">सक्रिय</Badge>
                        ) : (
                          <Badge variant="slate">निष्क्रिय</Badge>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(tpl)}
                            className="p-1.5 text-stone-600 hover:text-stone-950 hover:bg-stone-200 transition-colors"
                            title="सम्पादन गर्नुहोस्"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(tpl.id)}
                            className="p-1.5 text-rose-600 hover:text-rose-900 hover:bg-rose-50 transition-colors"
                            title="हटाउनुहोस्"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Create or Edit Workflow Stage Template */}
      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingTemplate ? 'कार्यप्रवाह चरण ढाँचा सम्पादन गर्नुहोस्' : 'नयाँ कार्यप्रवाह चरण ढाँचा सिर्जना गर्नुहोस्'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-800 mb-1">
                ढाँचाको नाम (नेपालीमा) *:
              </label>
              <input
                type="text"
                required
                value={nameNepali}
                onChange={(e) => setNameNepali(e.target.value)}
                placeholder="उदा. सामान्य छपाई कार्यप्रवाह वा डिजिटल सिधा"
                className="w-full text-xs px-2.5 py-2 bg-stone-50 border border-stone-300 font-semibold text-stone-900 focus:outline-none focus:bg-white focus:border-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-800 mb-1">
                कोड / स्लग (Code/Slug):
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="उदा. digital_direct_flow"
                className="w-full text-xs px-2.5 py-2 bg-stone-50 border border-stone-300 font-mono text-stone-900 focus:outline-none focus:bg-white focus:border-stone-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-800 mb-1">
              विवरण (वैकल्पिक):
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="यस ढाँचा प्रयोग हुने कामको संक्षिप्त विवरण..."
              className="w-full text-xs px-2.5 py-2 bg-stone-50 border border-stone-300 text-stone-900 focus:outline-none focus:bg-white focus:border-stone-900"
            />
          </div>

          {/* Department Stage Order Builder */}
          <div className="border border-stone-300 p-3 bg-stone-50/50 space-y-3">
            <div className="flex items-center justify-between border-b border-stone-200 pb-2">
              <span className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-stone-700" />
                उत्पादन विभाग तथा चरणहरूको क्रम (Stage Order) *
              </span>
              <span className="text-[11px] text-stone-500 font-medium">
                कुल चरण: {toNepaliDigits(stages.length)}
              </span>
            </div>

            {/* Stages Sequence List */}
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {stages.map((stage, idx) => {
                const dept = departments.find((d) => d.id === stage.departmentId);
                const isFirst = idx === 0;
                const isLast = idx === stages.length - 1;
                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 p-2 bg-white border border-stone-300 shadow-2xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 flex items-center justify-center bg-stone-900 text-white font-bold text-[10px]">
                        {toNepaliDigits(idx + 1)}
                      </span>
                      <span className="font-bold text-xs text-stone-900">
                        {dept?.nameNepali || 'अज्ञात विभाग'}
                      </span>
                      <span className="text-[10px] text-stone-400 font-mono">
                        ({dept?.code || ''})
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isFirst}
                        onClick={() => handleMoveUp(idx)}
                        className="p-1 text-stone-500 hover:text-stone-900 hover:bg-stone-100 disabled:opacity-20"
                        title="माथि सार्नुहोस्"
                      >
                        <MoveUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isLast}
                        onClick={() => handleMoveDown(idx)}
                        className="p-1 text-stone-500 hover:text-stone-900 hover:bg-stone-100 disabled:opacity-20"
                        title="तल सार्नुहोस्"
                      >
                        <MoveDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveStage(idx)}
                        className="p-1 text-rose-500 hover:text-rose-800 hover:bg-rose-100 ml-1 cursor-pointer transition-colors rounded-xs"
                        title="यो विभाग हटाउनुहोस्"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {stages.length === 0 && (
                <div className="p-3 text-center text-xs text-stone-400 italic bg-white border border-dashed border-stone-300">
                  कुनै विभाग थपिएको छैन। तलबाट विभाग चयन गरी थप्नुहोस्।
                </div>
              )}
            </div>

            {/* Add Department selector */}
            <div className="flex items-center gap-2 pt-1 border-t border-stone-200">
              <select
                value={deptToAdd}
                onChange={(e) => setDeptToAdd(e.target.value)}
                className="flex-1 text-xs px-2.5 py-1.5 bg-white border border-stone-300 font-medium text-stone-900 focus:outline-none focus:border-stone-900"
              >
                <option value="">-- विभाग छान्नुहोस् र थप्नुहोस् --</option>
                {activeDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nameNepali} ({d.code})
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddDepartment}
                disabled={!deptToAdd}
                className="flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>चरण थप्नुहोस्</span>
              </Button>
            </div>
          </div>

          {/* Is Default Checkbox */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isDefaultCheckbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="rounded-none text-stone-900 focus:ring-stone-900"
            />
            <label htmlFor="isDefaultCheckbox" className="text-xs font-bold text-stone-800 cursor-pointer">
              यसलाई नयाँ अर्डरहरूका लागि पूर्वनिर्धारित (Default) ढाँचा बनाउनुहोस्
            </label>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-200">
            <Button type="button" variant="outline" size="sm" onClick={closeModal}>
              रद्द गर्नुहोस्
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {createMutation.isPending || updateMutation.isPending
                ? 'सुरक्षित हुँदैछ...'
                : editingTemplate
                ? 'परिमार्जन सुरक्षित गर्नुहोस्'
                : 'ढाँचा सिर्जना गर्नुहोस्'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => confirmDeleteId && deleteMutation.mutate(confirmDeleteId)}
        title="कार्यप्रवाह चरण ढाँचा मेटाउने पुष्टि"
        description="के तपाईं यो कार्यप्रवाह चरण ढाँचा निष्क्रिय/हटाउन निश्चित हुनुहुन्छ? यो ढाँचा नयाँ अर्डरहरूमा छनोट गर्न पाइने छैन।"
        confirmLabel="हटाउनुहोस्"
      />
    </div>
  );
};
