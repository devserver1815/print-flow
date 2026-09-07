import { Entity, Column } from 'typeorm';
import { BaseEntity } from '../common/base.entity';

@Entity('measurement_units')
export class MeasurementUnitEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 100, unique: true, name: 'name_nepali' })
  nameNepali: string;

  @Column({ type: 'varchar', length: 24 })
  abbreviation: string;

  @Column({ type: 'int', name: 'sort_order', default: 0 })
  sortOrder: number;

  @Column({ type: 'boolean', name: 'is_active', default: true })
  isActive: boolean;
}
