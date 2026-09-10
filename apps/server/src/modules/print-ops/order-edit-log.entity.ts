import { Entity, Column, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../common/base.entity';
import { EmployeeEntity } from '../payroll/employee.entity';
import { JobOrderEntity } from './job-order.entity';

export interface OrderFieldChange {
  field: string;
  labelNepali: string;
  oldValue: any;
  newValue: any;
}

@Entity('order_edit_logs')
export class OrderEditLogEntity extends BaseEntity {
  @Index()
  @Column({ type: 'uuid', name: 'order_id' })
  orderId: string;

  @ManyToOne(() => JobOrderEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order?: JobOrderEntity;

  @Column({ type: 'uuid', name: 'edited_by_user_id', nullable: true })
  editedByUserId?: string | null;

  @ManyToOne(() => EmployeeEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'edited_by_user_id' })
  editedByUser?: EmployeeEntity;

  @Column({ type: 'varchar', length: 160, name: 'editor_name', nullable: true })
  editorName?: string;

  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  changes: OrderFieldChange[];

  @Column({ type: 'jsonb', name: 'snapshot_before', nullable: true })
  snapshotBefore?: Record<string, any>;

  @Column({ type: 'jsonb', name: 'snapshot_after', nullable: true })
  snapshotAfter?: Record<string, any>;

  @Column({ type: 'text', nullable: true })
  notes?: string;
}