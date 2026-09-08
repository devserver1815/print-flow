import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../common/base.entity';
import { RoleEntity } from '../settings/role.entity';

export type AccountType = 'सम्पत्ति' | 'दायित्व' | 'आम्दानी' | 'खर्च';

@Entity('accounts')
export class AccountEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 50, unique: true, name: 'account_number' })
  accountNumber: string;

  @Column({ type: 'varchar', length: 255, name: 'name_nepali' })
  nameNepali: string;

  @Column({ type: 'varchar', length: 50 })
  type: AccountType;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
  balance: number;

  @Column({ type: 'uuid', name: 'role_id', nullable: true })
  roleId?: string;

  @ManyToOne(() => RoleEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'role_id' })
  role?: RoleEntity;
}

