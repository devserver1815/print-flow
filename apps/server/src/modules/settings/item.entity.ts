import { Entity, Column, Index } from 'typeorm';
import { BaseEntity } from '../common/base.entity';

@Entity('items')
export class ItemEntity extends BaseEntity {
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 100 })
  sku: string;

  @Index()
  @Column({ type: 'varchar', length: 100, name: 'acc_code' })
  accCode: string;

  @Index()
  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'text', nullable: true })
  detail?: string;

  @Column({ type: 'varchar', length: 80, nullable: true })
  category?: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0, name: 'unit_price' })
  unitPrice: number;

  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive: boolean;
}
