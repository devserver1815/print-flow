import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../common/base.entity';
import { WorkflowTemplateEntity } from './workflow-template.entity';

@Entity('order_types')
export class OrderTypeEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 80, unique: true })
  code: string;

  @Column({ type: 'varchar', length: 160, name: 'name_nepali' })
  nameNepali: string;

  @Column({ type: 'varchar', length: 120 })
  nature: string;

  @Column({ type: 'varchar', length: 80, name: 'form_key', default: 'print' })
  formKey: string;

  @Column({ type: 'jsonb', name: 'form_schema', default: {} })
  formSchema: Record<string, any>;

  @Column({ type: 'uuid', name: 'workflow_template_id', nullable: true })
  workflowTemplateId?: string;

  @ManyToOne(() => WorkflowTemplateEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'workflow_template_id' })
  workflowTemplate?: WorkflowTemplateEntity;

  @Column({ type: 'boolean', name: 'is_active', default: true })
  isActive: boolean;

  @Column({ type: 'boolean', name: 'is_default', default: false })
  isDefault: boolean;
}
