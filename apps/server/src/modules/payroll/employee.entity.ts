import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../common/base.entity';
import { DepartmentEntity } from '../settings/department.entity';
import { RoleEntity } from '../settings/role.entity';

export type UserRole = string;

@Entity('employees')
export class EmployeeEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 50, unique: true, name: 'employee_code' })
  employeeCode: string;

  @Column({ type: 'varchar', length: 100, nullable: true, name: 'account_code' })
  accountCode?: string | null;

  @Column({ type: 'varchar', length: 255, name: 'name_nepali' })
  nameNepali: string;

  @Column({ type: 'varchar', length: 100, unique: true, nullable: true, name: 'username' })
  username?: string;

  @Column({ type: 'varchar', length: 320, nullable: true, unique: true })
  email?: string;

  @Column({ type: 'varchar', length: 50, name: 'phone' })
  phone: string;

  @Column({ type: 'uuid', name: 'department_id', nullable: true })
  departmentId?: string;

  @ManyToOne(() => DepartmentEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'department_id' })
  department?: DepartmentEntity;

  @Column({ type: 'varchar', length: 150, name: 'designation_nepali' })
  designationNepali: string;

  @Column({ type: 'varchar', length: 64, default: 'design' })
  role: UserRole;

  @Column({ type: 'uuid', name: 'role_id', nullable: true })
  roleId?: string;

  @ManyToOne(() => RoleEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'role_id' })
  roleRecord?: RoleEntity;

  @Column({ type: 'varchar', name: 'password_hash', select: false, nullable: true })
  passwordHash?: string;

  @Column({ type: 'varchar', length: 50, name: 'joining_date', nullable: true })
  joiningDate?: string;

  @Column({ type: 'boolean', name: 'is_active', default: true })
  isActive: boolean;
}
