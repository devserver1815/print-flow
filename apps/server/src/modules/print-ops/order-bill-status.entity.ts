import {
  Entity,
  Column,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { JobOrderEntity } from './job-order.entity';

export type OrderBillStatusValue = 'added' | 'not_added';

@Entity('order_bill_status')
export class OrderBillStatusEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column({ type: 'uuid', name: 'order_id', unique: true })
  orderId: string;

  @OneToOne(() => JobOrderEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order?: JobOrderEntity;

  @Column({ type: 'varchar', length: 20, name: 'status', default: 'not_added' })
  status: OrderBillStatusValue;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;
}
