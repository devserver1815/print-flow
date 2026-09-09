import React, { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { WorkflowTemplate, Department } from '../../services/api';
import { toNepaliDigits } from '../../locales/i18n';

interface WorkflowStageSelectorProps {
  workflowTemplateId?: string;
  onWorkflowTemplateChange: (templateId: string, template?: WorkflowTemplate) => void;
  workflowTemplates: WorkflowTemplate[];
  departments: Department[];
}

export const WorkflowStageSelector: React.FC<WorkflowStageSelectorProps> = ({
  workflowTemplateId,
  onWorkflowTemplateChange,
  workflowTemplates,
  departments,
}) => {
  // Auto-select default template if no template is selected
  useEffect(() => {
    if (!workflowTemplateId && workflowTemplates.length > 0) {
      const defaultTpl = workflowTemplates.find((t) => t.isDefault) || workflowTemplates[0];
      if (defaultTpl) {
        onWorkflowTemplateChange(defaultTpl.id, defaultTpl);
      }
    }
  }, [workflowTemplateId, workflowTemplates]);

  const selectedTemplate = workflowTemplates.find((t) => t.id === workflowTemplateId);

  const handleTemplateSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const tplId = e.target.value;
    const tpl = workflowTemplates.find((t) => t.id === tplId);
    onWorkflowTemplateChange(tplId, tpl);
  };

  // Preview stages for display
  const displayStages = (selectedTemplate?.steps || [])
    .slice()
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((s) => {
      const dept = departments.find((d) => d.id === s.departmentId);
      return dept?.nameNepali || s.department?.nameNepali || 'विभाग';
    });

  return (
    <div className="space-y-1 min-h-0 pt-0.5">
      <label className="block text-[10px] font-bold text-stone-800">
        कार्यप्रवाह चरण ढाँचा (Workflow Template) *:
      </label>

      <select
        value={workflowTemplateId || ''}
        onChange={handleTemplateSelect}
        className="w-full bg-white border border-stone-400 focus:border-stone-900 focus:ring-1 focus:ring-stone-900 px-2 py-1 font-bold text-xs text-stone-900 rounded-none leading-relaxed h-[32px]"
      >
        {workflowTemplates.map((t) => (
          <option key={t.id} value={t.id}>
            {t.nameNepali} {t.isDefault ? '(डिफल्ट ढाँचा)' : ''}
          </option>
        ))}
        {workflowTemplates.length === 0 && (
          <option value="">कुनै ढाँचा फेला परेन</option>
        )}
      </select>

      {/* Visual Stages Sequence */}
      {displayStages.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {displayStages.map((name, idx) => (
            <React.Fragment key={idx}>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-stone-100 border border-stone-300 text-[10px] font-bold text-stone-800">
                <span className="text-[9px] text-stone-500 font-semibold">{toNepaliDigits(idx + 1)}.</span>
                {name}
              </span>
              {idx < displayStages.length - 1 && (
                <ArrowRight className="w-3 h-3 text-stone-400 shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
};
