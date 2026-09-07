import { Entity, Column } from 'typeorm';
import { BaseEntity } from '../common/base.entity';

export type PaymentStatus = 'भुक्तानी_भयो' | 'आंशिक' | 'बाँकी';

@Entity('invoices')
export class InvoiceEntity extends BaseEntity {
  @Column({ type: 'varchar', length: 50, unique: true, name: 'invoice_number' })
  invoiceNumber: string;

  @Column({ type: 'varchar', length: 255, name: 'customer_name' })
  customerName: string;

  @Column({ type: 'varchar', length: 50, nullable: true, name: 'job_order_id' })
  jobOrderId?: string;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  subtotal: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, name: 'vat_amount', default: 0 })
  vatAmount: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, name: 'grand_total', default: 0 })
  grandTotal: number;

  @Column({ type: 'varchar', length: 50, name: 'payment_status', default: 'बाँकी' })
  paymentStatus: PaymentStatus;
}
