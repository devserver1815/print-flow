import { Entity, Column } from 'typeorm';
import { BaseEntity } from '../common/base.entity';

@Entity('departments')
export class DepartmentEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 64, unique: true })
  code: string;

  @Column({ type: 'varchar', length: 120, name: 'name_nepali' })
  nameNepali: string;

  @Column({ type: 'varchar', length: 64, name: 'icon_key', default: 'layers-3' })
  iconKey: string;

  @Column({ type: 'varchar', length: 20, default: '#0d9488' })
  color: string;

  @Column({ type: 'uuid', name: 'head_user_id', nullable: true })
  headUserId?: string;

  @Column({ type: 'int', name: 'sort_order', default: 0 })
  sortOrder: number;

  @Column({ type: 'boolean', name: 'is_active', default: true })
  isActive: boolean;

  @Column({ type: 'timestamptz', name: 'archived_at', nullable: true })
  archivedAt?: Date;
}
