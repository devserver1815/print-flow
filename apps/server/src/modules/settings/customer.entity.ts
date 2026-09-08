import { Entity, Column, Index } from 'typeorm';
import { BaseEntity } from '../common/base.entity';

@Entity('customers')
export class CustomerEntity extends BaseEntity {
  @Index()
  @Column({ type: 'varchar', length: 100, nullable: true, name: 'account_code' })
  accountCode?: string | null;

  @Index()
  @Column({ type: 'varchar', length: 180, nullable: true, name: 'company_name' })
  companyName?: string;

  @Index()
  @Column({ type: 'varchar', length: 160, name: 'contact_person' })
  contactPerson: string;

  @Index()
  @Column({ type: 'varchar', length: 64, nullable: true })
  pan?: string;

  @Index()
  @Column({ type: 'varchar', length: 80, nullable: true })
  mobile?: string;

  @Column({ type: 'varchar', length: 320, nullable: true })
  email?: string;

  @Column({ type: 'text', nullable: true })
  address?: string;
}
