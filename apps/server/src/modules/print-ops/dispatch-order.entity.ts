import { Entity, Column, Index, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../common/base.entity';
import { JobOrderEntity } from './job-order.entity';
import { EmployeeEntity } from '../payroll/employee.entity';
import { CompanyEntity } from '../settings/company.entity';

export interface DispatchItemRecord {
  sn: number;
  product: string;
  quantity: number | string;
  unit?: string;
  rate?: string;
  amount?: string;
  remarks?: string;
}

@Entity('dispatch_orders')
export class DispatchOrderEntity extends BaseEntity {
  @Index()
  @Column({ type: 'uuid', name: 'order_id' })
  orderId: string;

  @ManyToOne(() => JobOrderEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order?: JobOrderEntity;

  @Index()
  @Column({ type: 'varchar', length: 64, name: 'dispatch_number' })
  dispatchNumber: string;

  @Index()
  @Column({ type: 'uuid', name: 'company_id', nullable: true })
  companyId?: string | null;

  @ManyToOne(() => CompanyEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'company_id' })
  company?: CompanyEntity | null;

  @Column({ type: 'int', name: 'chalani_seq', nullable: true })
  chalaniSeq?: number | null;

  @Column({ type: 'varchar', length: 32, name: 'dispatch_date' })
  dispatchDate: string;

  @Column({ type: 'uuid', name: 'created_by_user_id', nullable: true })
  createdByUserId?: string | null;

  @ManyToOne(() => EmployeeEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_user_id' })
  createdByEmployee?: EmployeeEntity | null;

  @Column({ type: 'varchar', length: 160, name: 'created_by_name' })
  createdByName: string;

  @Column({ type: 'varchar', length: 64, name: 'transport_mode', default: 'सडक (Road)' })
  transportMode: string;

  @Column({ type: 'varchar', length: 64, name: 'approx_distance', nullable: true })
  approxDistance?: string | null;

  @Column({ type: 'varchar', length: 64, name: 'transaction_type', default: 'सामान आपूर्ति (Supply)' })
  transactionType: string;

  @Column({ type: 'varchar', length: 120, name: 'document_details', nullable: true })
  documentDetails?: string | null;

  @Column({ type: 'varchar', length: 160, name: 'transport_id_name', nullable: true })
  transportIdName?: string | null;

  @Column({ type: 'varchar', length: 64, name: 'transport_doc_no', nullable: true })
  transportDocNo?: string | null;

  @Column({ type: 'varchar', length: 64, name: 'vehicle_number', nullable: true })
  vehicleNumber?: string | null;

  @Column({ type: 'varchar', length: 120, name: 'driver_name', nullable: true })
  driverName?: string | null;

  @Column({ type: 'varchar', length: 64, name: 'driver_phone', nullable: true })
  driverPhone?: string | null;

  @Column({ type: 'varchar', length: 160, name: 'from_name', default: 'प्रिन्टफ्लो डिजिटल प्रेस' })
  fromName: string;

  @Column({ type: 'varchar', length: 64, name: 'from_pan', default: '६००००००००' })
  fromPan: string;

  @Column({ type: 'text', name: 'from_address', default: 'काठमाडौं, नेपाल' })
  fromAddress: string;

  @Column({ type: 'varchar', length: 160, name: 'from_dispatch_from', default: 'मुख्य शाखा' })
  fromDispatchFrom: string;

  @Column({ type: 'varchar', length: 160, name: 'to_name' })
  toName: string;

  @Column({ type: 'varchar', length: 64, name: 'to_pan', nullable: true })
  toPan?: string | null;

  @Column({ type: 'text', name: 'to_address', nullable: true })
  toAddress?: string | null;

  @Column({ type: 'text', name: 'to_ship_to', nullable: true })
  toShipTo?: string | null;

  @Column({ type: 'jsonb', name: 'items', default: () => "'[]'::jsonb" })
  items: DispatchItemRecord[];

  @Column({ type: 'numeric', precision: 12, scale: 2, name: 'total_quantity', default: 0 })
  totalQuantity: number;

  @Column({ type: 'text', name: 'notes', nullable: true })
  notes?: string | null;

  @Column({ type: 'varchar', length: 160, name: 'receiver_signature_name', nullable: true })
  receiverSignatureName?: string | null;

  @Column({ type: 'varchar', length: 160, name: 'authorized_signature_name', nullable: true })
  authorizedSignatureName?: string | null;

  @Column({ type: 'varchar', length: 32, name: 'status', default: 'issued' })
  status: string;
}
