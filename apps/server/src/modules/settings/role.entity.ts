import { Entity, Column, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from '../common/base.entity';
import { ModulePermissionEntity } from './module-permission.entity';
import { DepartmentEntity } from './department.entity';

@Entity('roles')
export class RoleEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 50, unique: true })
  code: string;

  @Column({ type: 'varchar', length: 150, name: 'name_nepali' })
  nameNepali: string;

  @Column({ type: 'varchar', length: 150, name: 'name_english' })
  nameEnglish: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  department: string;

  @Column({ type: 'uuid', nullable: true, name: 'department_id' })
  departmentId?: string | null;

  @ManyToOne(() => DepartmentEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'department_id' })
  departmentRecord?: DepartmentEntity;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'int', default: 10, name: 'sort_order' })
  sortOrder: number;

  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive: boolean;

  @OneToMany(() => ModulePermissionEntity, (mp) => mp.role)
  permissions?: ModulePermissionEntity[];
}
