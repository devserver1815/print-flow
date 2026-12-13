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

  @Column({ type: 'varchar', length: 64, name: 'vehicle_number', nullable: true })
  vehicleNumber?: string | null;

  @Column({ type: 'varchar', length: 120, name: 'driver_name', nullable: true })
  driverName?: string | null;

  @Column({ type: 'varchar', length: 64, name: 'driver_phone', nullable: true })
  driverPhone?: string | null;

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
