import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../common/base.entity';
import { DepartmentEntity } from '../settings/department.entity';

export type UserRole = 'admin' | 'design' | 'print' | 'post_print' | 'delivery' | 'accounting' | 'user';

@Entity('employees')
export class EmployeeEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 50, unique: true, name: 'employee_code' })
  employeeCode: string;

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

  @Column({ type: 'varchar', name: 'password_hash', select: false, nullable: true })
  passwordHash?: string;

  @Column({ type: 'decimal', precision: 12, scale: 2, name: 'monthly_base_salary', default: 0 })
  monthlyBaseSalary: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'hourly_rate', default: 0 })
  hourlyRate: number;

  @Column({ type: 'date', name: 'joining_date', nullable: true })
  joiningDate?: string;

  @Column({ type: 'boolean', name: 'is_active', default: true })
  isActive: boolean;
}
