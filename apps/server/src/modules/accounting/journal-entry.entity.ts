import { Entity, Column } from 'typeorm';
import { BaseEntity } from '../common/base.entity';

@Entity('journal_entries')
export class JournalEntryEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 50, unique: true, name: 'entry_number' })
  entryNumber: string;

  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'varchar', length: 500, name: 'description_nepali' })
  descriptionNepali: string;

  @Column({ type: 'varchar', length: 50, name: 'debit_account_id' })
  debitAccountId: string;

  @Column({ type: 'varchar', length: 50, name: 'credit_account_id' })
  creditAccountId: string;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  amount: number;
}
