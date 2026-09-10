import { Entity, Column, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../common/base.entity';
import { EmployeeEntity } from '../payroll/employee.entity';
import { DepartmentEntity } from '../settings/department.entity';

export type OrderActivityType =
  | 'order_created'
  | 'ownership_taken'
  | 'ownership_dropped'
  | 'task_assigned'
  | 'department_moved'
  | 'order_completed'
  | 'status_changed'
  | 'note_added'
  | 'dispatch_generated'
  | 'pdf_downloaded'
  | 'public_link_viewed'
  | 'auth_failed'
  | 'partial_dispatched'
  | 'partial_received'
  | 'order_data_normalized';

@Entity('order_activities')
export class OrderActivityEntity extends BaseEntity {
  @Index()
  @Column({ type: 'uuid', name: 'order_id', nullable: true })
  orderId?: string | null;

  @Column({ type: 'uuid', name: 'actor_user_id', nullable: true })
  actorUserId?: string | null;

  @ManyToOne(() => EmployeeEntity, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'actor_user_id' })
  actorUser?: EmployeeEntity;

  @Column({ type: 'uuid', name: 'assigned_employee_id', nullable: true })
  assignedEmployeeId?: string | null;

  @ManyToOne(() => EmployeeEntity, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'assigned_employee_id' })
  assignedEmployee?: EmployeeEntity;

  @Column({ type: 'varchar', length: 160, name: 'actor_name', nullable: true })
  actorName?: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  department?: string;

  @ManyToOne(() => DepartmentEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'department', referencedColumnName: 'code' })
  departmentRecord?: DepartmentEntity;

  @Column({ type: 'varchar', length: 60, name: 'activity_type' })
  activityType: OrderActivityType;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'varchar', length: 64, name: 'from_department', nullable: true })
  fromDepartment?: string;

  @ManyToOne(() => DepartmentEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'from_department', referencedColumnName: 'code' })
  fromDepartmentRecord?: DepartmentEntity;

  @Column({ type: 'varchar', length: 64, name: 'to_department', nullable: true })
  toDepartment?: string;

  @ManyToOne(() => DepartmentEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'to_department', referencedColumnName: 'code' })
  toDepartmentRecord?: DepartmentEntity;

  @Column({ type: 'varchar', length: 50, name: 'from_status', nullable: true })
  fromStatus?: string;

  @Column({ type: 'varchar', length: 50, name: 'to_status', nullable: true })
  toStatus?: string;
}
