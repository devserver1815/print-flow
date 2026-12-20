import { Entity, Column, Index, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../common/base.entity';
import { EmployeeEntity } from '../payroll/employee.entity';
import { JobOrderEntity } from '../print-ops/job-order.entity';

export type NotificationType =
  | 'order_created'
  | 'task_assigned'
  | 'task_started'
  | 'task_completed'
  | 'task_dropped'
  | 'process_moved'
  | 'partial_received'
  | 'dispatch_generated'
  | 'note_added'
  | 'order_updated';

@Entity('notifications')
@Index('IDX_notifications_recipient_read_created', ['recipientUserId', 'isRead', 'createdAt'])
@Index('IDX_notifications_read_cleanup', ['isRead', 'readAt'])
export class NotificationEntity extends BaseEntity {
  @Column({ type: 'uuid', name: 'recipient_user_id' })
  recipientUserId: string;

  @ManyToOne(() => EmployeeEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'recipient_user_id' })
  recipientUser?: EmployeeEntity;

  @Column({ type: 'uuid', name: 'actor_user_id', nullable: true })
  actorUserId?: string | null;

  @ManyToOne(() => EmployeeEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'actor_user_id' })
  actorUser?: EmployeeEntity | null;

  @Column({ type: 'uuid', name: 'order_id', nullable: true })
  orderId?: string | null;

  @ManyToOne(() => JobOrderEntity, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order?: JobOrderEntity | null;

  @Column({ type: 'varchar', length: 40 })
  type: NotificationType;

  @Column({ type: 'varchar', length: 160 })
  title: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'varchar', length: 255, name: 'action_url', nullable: true })
  actionUrl?: string | null;

  @Column({ type: 'varchar', length: 64, name: 'department_code', nullable: true })
  departmentCode?: string | null;

  @Column({ type: 'boolean', name: 'is_read', default: false })
  isRead: boolean;

  @Column({ type: 'timestamptz', name: 'read_at', nullable: true })
  readAt?: Date | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata?: Record<string, any> | null;
}
