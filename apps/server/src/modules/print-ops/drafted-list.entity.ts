import { Entity, Column, Index } from 'typeorm';
import { BaseEntity } from '../common/base.entity';

export type DraftedItemType = 'customer' | 'product';

@Entity('drafted_lists')
export class DraftedListEntity extends BaseEntity {
  @Index()
  @Column({ type: 'varchar', length: 50 })
  type: DraftedItemType; // 'customer' | 'product'

  @Index()
  @Column({ type: 'varchar', length: 255 })
  title: string; // Customer name or Product title

  @Column({ type: 'varchar', length: 50, nullable: true, name: 'order_number' })
  orderNumber?: string;

  @Column({ type: 'jsonb', nullable: true })
  detail?: Record<string, any>; // Stores contact, phone, pan, address, unit, source, etc.

  @Column({ type: 'boolean', default: false, name: 'is_converted' })
  isConverted: boolean;
}
