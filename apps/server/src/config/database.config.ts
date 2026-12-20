import { DataSourceOptions } from 'typeorm';
import path from 'path';
import { env } from './env.config';
import { DepartmentEntity } from '../modules/settings/department.entity';
import { EmployeeEntity } from '../modules/payroll/employee.entity';
import { CustomerEntity } from '../modules/settings/customer.entity';
import { MeasurementUnitEntity } from '../modules/settings/measurement-unit.entity';
import { ProductionMachineEntity } from '../modules/settings/machine.entity';
import { WorkflowTemplateEntity, WorkflowTemplateStepEntity } from '../modules/settings/workflow-template.entity';
import { OrderTypeEntity } from '../modules/settings/order-type.entity';
import { JobOrderEntity } from '../modules/print-ops/job-order.entity';
import { OrderActivityEntity } from '../modules/print-ops/order-activity.entity';
import { AccountEntity } from '../modules/accounting/account.entity';
import { InvoiceEntity } from '../modules/accounting/invoice.entity';
import { JournalEntryEntity } from '../modules/accounting/journal-entry.entity';
import { SetupParameterEntity } from '../modules/settings/setup-parameter.entity';
import { ItemEntity } from '../modules/settings/item.entity';
import { RoleEntity } from '../modules/settings/role.entity';
import { ModulePermissionEntity } from '../modules/settings/module-permission.entity';
import { DraftedListEntity } from '../modules/print-ops/drafted-list.entity';
import { OrderEditLogEntity } from '../modules/print-ops/order-edit-log.entity';
import { DispatchOrderEntity } from '../modules/print-ops/dispatch-order.entity';
import { OrderBillStatusEntity } from '../modules/print-ops/order-bill-status.entity';
import {
  CompanyEntity,
  CompanyMetadataEntity,
  CompanyChalaniSequenceEntity,
} from '../modules/settings/company.entity';
import { NotificationEntity } from '../modules/notifications/notification.entity';
import { PushSubscriptionEntity } from '../modules/notifications/push-subscription.entity';

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: env.db.host,
  port: env.db.port,
  username: env.db.user,
  password: env.db.password,
  database: env.db.database,
  ssl: env.db.ssl ? { rejectUnauthorized: false } : false,
  // Refinement 1: Explicitly false to prevent race conditions with migrations
  synchronize: false,
  logging: env.db.logging,
  entities: [
    DepartmentEntity,
    EmployeeEntity,    // kept — used by RBAC, job-order assignment, Settings → Staff UI
    CustomerEntity,
    MeasurementUnitEntity,
    ProductionMachineEntity,
    WorkflowTemplateEntity,
    WorkflowTemplateStepEntity,
    OrderTypeEntity,
    JobOrderEntity,
    OrderActivityEntity,
    OrderEditLogEntity,
    AccountEntity,
    InvoiceEntity,
    JournalEntryEntity,
    SetupParameterEntity,
    ItemEntity,
    RoleEntity,
    ModulePermissionEntity,
    DraftedListEntity,
    DispatchOrderEntity,
    OrderBillStatusEntity,
    CompanyEntity,
    CompanyMetadataEntity,
    CompanyChalaniSequenceEntity,
    NotificationEntity,
    PushSubscriptionEntity,
    // TimecardEntity  — removed (table dropped by migration 1725720000000)
    // SalaryPayoutEntity — removed (table dropped by migration 1725720000000)
  ],
  migrations: [path.join(__dirname, '../database/migrations/*.{ts,js}')],
  extra: {
    // Ensure UTF-8 client encoding for full Devanagari Unicode support
    client_encoding: 'UTF8',
  },
};
