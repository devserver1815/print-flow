import { Entity, Column } from 'typeorm';
import { BaseEntity } from '../common/base.entity';

export type PaperStockStatus = 'पर्याप्त' | 'न्यून' | 'सकियो';

@Entity('paper_stocks')
export class PaperStockEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 255, name: 'paper_name' })
  paperName: string;

  @Column({ type: 'int' })
  gsm: number;

  @Column({ type: 'varchar', length: 50, name: 'sheet_size' })
  sheetSize: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'reams_available', default: 0 })
  reamsAvailable: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'min_threshold', default: 10 })
  minThreshold: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, name: 'rate_per_ream', default: 0 })
  ratePerReam: number;

  @Column({ type: 'varchar', length: 50, default: 'पर्याप्त' })
  status: PaperStockStatus;
}
