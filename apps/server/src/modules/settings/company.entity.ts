import { Entity, Column, Index, ManyToOne, JoinColumn, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { BaseEntity } from '../common/base.entity';

@Entity('companies')
export class CompanyEntity extends BaseEntity {
  @Index()
  @Column({ type: 'varchar', length: 160 })
  name: string;

  @Column({ type: 'varchar', length: 160, name: 'name_en', nullable: true })
  nameEn?: string | null;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64, unique: true, nullable: true })
  code?: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  pan?: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  vat?: string | null;

  @Column({ type: 'text', nullable: true })
  address?: string | null;

  @Column({ type: 'varchar', length: 160, name: 'dispatch_from', nullable: true })
  dispatchFrom?: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  phone?: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  email?: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  website?: string | null;

  @Column({ type: 'varchar', length: 160, name: 'authorized_signatory_name', nullable: true })
  authorizedSignatoryName?: string | null;

  @Column({ type: 'text', nullable: true })
  logo?: string | null;

  @Column({ type: 'text', name: 'logo_data', nullable: true, select: false })
  logoData?: string | null;

  @Column({ type: 'varchar', length: 64, name: 'dispatch_prefix', default: 'DB-२०८१-' })
  dispatchPrefix: string;

  @Column({ type: 'varchar', length: 64, name: 'dispatch_suffix', default: '' })
  dispatchSuffix: string;

  @Column({ type: 'int', name: 'dispatch_sn_pad', default: 3 })
  dispatchSnPad: number;

  @Column({ type: 'text', name: 'dispatch_terms', nullable: true })
  dispatchTerms?: string | null;

  @Column({ type: 'boolean', name: 'is_default', default: false })
  isDefault: boolean;

  @Column({ type: 'boolean', name: 'is_active', default: true })
  isActive: boolean;
}

@Entity('company_metadata')
@Index(['companyId', 'key'], { unique: true })
export class CompanyMetadataEntity extends BaseEntity {
  @Index()
  @Column({ type: 'uuid', name: 'company_id' })
  companyId: string;

  @ManyToOne(() => CompanyEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company?: CompanyEntity;

  @Column({ type: 'varchar', length: 100 })
  key: string;

  @Column({ type: 'text', nullable: true })
  value?: string | null;
}

@Entity('company_chalani_sequences')
export class CompanyChalaniSequenceEntity {
  @PrimaryColumn({ type: 'uuid', name: 'company_id' })
  companyId: string;

  @ManyToOne(() => CompanyEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company?: CompanyEntity;

  @Column({ type: 'int', name: 'last_number', default: 0 })
  lastNumber: number;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;
}
