import { Entity, Column, Index, ManyToOne, OneToMany, JoinColumn } from 'typeorm';
import { BaseEntity } from '../common/base.entity';
import { OrderTypeEntity } from '../settings/order-type.entity';
import { WorkflowTemplateEntity } from '../settings/workflow-template.entity';
import { CustomerEntity } from '../settings/customer.entity';
import { EmployeeEntity } from '../payroll/employee.entity';
import { CompanyEntity } from '../settings/company.entity';

// Dynamic workflows may use any department display name as the current stage.
export type JobOrderStage = string;

@Entity('job_orders')
export class JobOrderEntity extends BaseEntity {
  @Index()
  @Column({ type: 'varchar', length: 100, unique: true, name: 'order_number' })
  orderNumber: string;

  @Index()
  @Column({ type: 'varchar', length: 100, unique: true, name: 'tracking_code' })
  trackingCode: string;

  @Index()
  @Column({ type: 'uuid', name: 'parent_order_id', nullable: true })
  parentOrderId?: string | null;

  @ManyToOne(() => JobOrderEntity, (order) => order.partialBatches, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'parent_order_id' })
  parentOrder?: JobOrderEntity | null;

  @OneToMany(() => JobOrderEntity, (order) => order.parentOrder)
  partialBatches?: JobOrderEntity[];

  @Column({ type: 'boolean', name: 'is_partial', default: false })
  isPartial: boolean;

  @Column({ type: 'varchar', length: 20, name: 'batch_suffix', nullable: true })
  batchSuffix?: string | null;

  @Column({ type: 'uuid', name: 'order_type_id', nullable: true })
  orderTypeId?: string;

  @ManyToOne(() => OrderTypeEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'order_type_id' })
  orderType?: OrderTypeEntity;

  @Column({ type: 'uuid', name: 'workflow_template_id', nullable: true })
  workflowTemplateId?: string;

  @ManyToOne(() => WorkflowTemplateEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'workflow_template_id' })
  workflowTemplate?: WorkflowTemplateEntity;

  @Column({ type: 'uuid', name: 'customer_id', nullable: true })
  customerId?: string;

  @ManyToOne(() => CustomerEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'customer_id' })
  customer?: CustomerEntity;

  @Column({ type: 'varchar', length: 255, name: 'job_title' })
  jobTitle: string;

  @Column({ type: 'varchar', length: 255, name: 'customer_name' })
  customerName: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  phone?: string;

  @Column({ type: 'varchar', length: 100, name: 'paper_type' })
  paperType: string;

  @Column({ type: 'int', default: 1 })
  quantity: number;

  @Column({ type: 'varchar', length: 50, default: 'नयाँ' })
  stage: JobOrderStage;

  @Column({ type: 'varchar', length: 64, name: 'current_department_code', default: 'design' })
  currentDepartmentCode: string;

  @Column({ type: 'varchar', length: 50, default: 'open' })
  status: 'open' | 'started' | 'completed';

  @Column({ type: 'varchar', length: 50, default: 'standard' })
  priority: 'standard' | 'rush' | 'urgent';

  @Column({ type: 'varchar', length: 50, name: 'delivery_date', nullable: true })
  deliveryDate?: string;

  @Column({ type: 'jsonb', name: 'production_items', nullable: true })
  productionItems?: Array<Record<string, any>>;

  @Column({ type: 'jsonb', name: 'extra_production_details', nullable: true })
  extraProductionDetails?: Record<string, any>;

  @Column({ type: 'uuid', name: 'assigned_to_employee_id', nullable: true })
  assignedToEmployeeId?: string | null;

  @ManyToOne(() => EmployeeEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assigned_to_employee_id' })
  assignedToEmployee?: EmployeeEntity;

  @Column({ type: 'varchar', length: 160, name: 'assigned_to_name', nullable: true })
  assignedToName?: string | null;

  @Index()
  @Column({ type: 'uuid', name: 'company_id', nullable: true })
  companyId?: string | null;

  @ManyToOne(() => CompanyEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'company_id' })
  company?: CompanyEntity | null;

  @Column({ type: 'jsonb', name: 'custom_workflow_stages', nullable: true })
  customWorkflowStages?: Array<{
    departmentCode: string;
    departmentName: string;
    sortOrder: number;
  }>;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @Column({ type: 'boolean', name: 'bill_added', default: false })
  billAdded: boolean;
}
