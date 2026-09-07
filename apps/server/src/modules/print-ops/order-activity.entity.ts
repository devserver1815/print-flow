import { Entity, Column, Index } from 'typeorm';
import { BaseEntity } from '../common/base.entity';

@Entity('order_activities')
export class OrderActivityEntity extends BaseEntity {
  @Index()
  @Column({ type: 'uuid', name: 'order_id' })
  orderId: string;

  @Column({ type: 'uuid', name: 'actor_user_id', nullable: true })
  actorUserId?: string;

  @Column({ type: 'varchar', length: 160, name: 'actor_name', nullable: true })
  actorName?: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  department?: string;

  @Column({ type: 'varchar', length: 60, name: 'activity_type' })
  activityType: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'varchar', length: 64, name: 'from_department', nullable: true })
  fromDepartment?: string;

  @Column({ type: 'varchar', length: 64, name: 'to_department', nullable: true })
  toDepartment?: string;

  @Column({ type: 'varchar', length: 50, name: 'from_status', nullable: true })
  fromStatus?: string;

  @Column({ type: 'varchar', length: 50, name: 'to_status', nullable: true })
  toStatus?: string;
}
