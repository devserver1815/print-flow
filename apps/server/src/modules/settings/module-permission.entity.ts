import { Entity, Column, ManyToOne, JoinColumn, Unique } from 'typeorm';
import { BaseEntity } from '../common/base.entity';
import { RoleEntity } from './role.entity';

@Entity('module_permission')
@Unique(['roleId', 'permissionKey'])
export class ModulePermissionEntity extends BaseEntity {
  @Column({ type: 'uuid', name: 'role_id' })
  roleId: string;

  @ManyToOne(() => RoleEntity, (r) => r.permissions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'role_id' })
  role: RoleEntity;

  @Column({ type: 'varchar', length: 64, name: 'module_key' })
  moduleKey: string;

  @Column({ type: 'varchar', length: 100, name: 'permission_key' })
  permissionKey: string;

  @Column({ type: 'boolean', default: true, name: 'is_granted' })
  isGranted: boolean;
}
