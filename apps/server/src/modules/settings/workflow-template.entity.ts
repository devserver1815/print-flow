import { Entity, Column, ManyToOne, OneToMany, JoinColumn } from 'typeorm';
import { BaseEntity } from '../common/base.entity';
import { DepartmentEntity } from './department.entity';

@Entity('workflow_templates')
export class WorkflowTemplateEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 80, unique: true })
  code: string;

  @Column({ type: 'varchar', length: 160, name: 'name_nepali' })
  nameNepali: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'boolean', name: 'is_active', default: true })
  isActive: boolean;

  @Column({ type: 'boolean', name: 'is_default', default: false })
  isDefault: boolean;

  @OneToMany(() => WorkflowTemplateStepEntity, (step) => step.workflowTemplate, { cascade: true })
  steps: WorkflowTemplateStepEntity[];
}

@Entity('workflow_template_steps')
export class WorkflowTemplateStepEntity extends BaseEntity {
  @Column({ type: 'uuid', name: 'workflow_template_id' })
  workflowTemplateId: string;

  @ManyToOne(() => WorkflowTemplateEntity, (t) => t.steps, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workflow_template_id' })
  workflowTemplate: WorkflowTemplateEntity;

  @Column({ type: 'uuid', name: 'department_id' })
  departmentId: string;

  @ManyToOne(() => DepartmentEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'department_id' })
  department: DepartmentEntity;

  /**
   * Refinement 5: Role required to perform work or handoff at this stage
   * (e.g. 'design', 'print', 'post_print', 'delivery', 'admin')
   */
  @Column({ type: 'varchar', length: 64, name: 'required_role', default: 'admin' })
  requiredRole: string;

  @Column({ type: 'int', name: 'sort_order', default: 10 })
  sortOrder: number;
}
