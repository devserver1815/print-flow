import { Entity, Column, Index, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../common/base.entity';
import { OrderTypeEntity } from '../settings/order-type.entity';
import { WorkflowTemplateEntity } from '../settings/workflow-template.entity';
import { CustomerEntity } from '../settings/customer.entity';
import { EmployeeEntity } from '../payroll/employee.entity';

export type JobOrderStage = 'नयाँ' | 'डिजाइन' | 'प्लेट' | 'छपाई' | 'फिनिसिङ' | 'सम्पन्न' | 'रद्द';

@Entity('job_orders')
export class JobOrderEntity extends BaseEntity {
  @Index()
  @Column({ type: 'varchar', length: 50, unique: true, name: 'order_number' })
  orderNumber: string;

  @Index()
  @Column({ type: 'varchar', length: 64, unique: true, name: 'tracking_code' })
  trackingCode: string;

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

  @Column({ type: 'decimal', precision: 12, scale: 2, name: 'unit_price', default: 0 })
  unitPrice: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, name: 'total_price', default: 0 })
  totalPrice: number;

  @Column({ type: 'varchar', length: 50, default: 'नयाँ' })
  stage: JobOrderStage;

  @Column({ type: 'varchar', length: 64, name: 'current_department_code', default: 'design' })
  currentDepartmentCode: string;

  @Column({ type: 'varchar', length: 50, default: 'open' })
  status: 'open' | 'started' | 'completed';

  @Column({ type: 'varchar', length: 50, default: 'standard' })
  priority: 'standard' | 'rush' | 'urgent';

  @Column({ type: 'date', name: 'delivery_date', nullable: true })
  deliveryDate?: string;

  @Column({ type: 'jsonb', name: 'production_items', nullable: true })
  productionItems?: Array<Record<string, any>>;

  @Column({ type: 'jsonb', name: 'extra_production_details', nullable: true })
  extraProductionDetails?: Record<string, any>;

  @Column({ type: 'uuid', name: 'assigned_to_employee_id', nullable: true })
  assignedToEmployeeId?: string;

  @ManyToOne(() => EmployeeEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assigned_to_employee_id' })
  assignedToEmployee?: EmployeeEntity;

  @Column({ type: 'text', nullable: true })
  notes?: string;
}
