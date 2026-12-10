import { Entity, Column } from 'typeorm';
import { BaseEntity } from '../common/base.entity';

@Entity('production_machines')
export class ProductionMachineEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 120, unique: true, name: 'name_nepali' })
  nameNepali: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  model?: string;

  @Column({ type: 'varchar', length: 160, name: 'owner_name', nullable: true })
  ownerName?: string | null;

  @Column({ type: 'uuid', name: 'owner_id', nullable: true })
  ownerId?: string | null;

  @Column({ type: 'boolean', name: 'is_active', default: true })
  isActive: boolean;
}
