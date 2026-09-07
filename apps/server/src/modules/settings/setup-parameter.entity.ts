import { Entity, Column, Index } from 'typeorm';
import { BaseEntity } from '../common/base.entity';

export type SetupParameterGroup = 'machine' | 'measurement_unit' | 'finishing' | string;

@Entity('setup_parameters')
@Index(['group', 'uniqueIdentifier'], { unique: true })
@Index(['group', 'slug'])
export class SetupParameterEntity extends BaseEntity {
  @Index()
  @Column({ type: 'varchar', length: 50 })
  group: SetupParameterGroup;

  @Column({ type: 'varchar', length: 100, name: 'unique_identifier' })
  uniqueIdentifier: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'varchar', length: 100 })
  slug: string;

  @Column({ type: 'int', default: 0 })
  orderby: number;

  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive: boolean;

  @Column({ type: 'jsonb', nullable: true, default: () => "'{}'" })
  detail?: Record<string, any>;
}
