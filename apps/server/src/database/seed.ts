import { ADToBS } from 'bikram-sambat-js';
import { AppDataSource, isDatabaseConnected } from './data-source';
import { JobOrderEntity } from '../modules/print-ops/job-order.entity';
import { EmployeeEntity } from '../modules/payroll/employee.entity';
import { OrderActivityEntity } from '../modules/print-ops/order-activity.entity';

/**
 * Safely converts an AD date string (YYYY-MM-DD or ISO timestamp) to Bikram Sambat (BS).
 * If the string is already a BS date (year >= 2060 and <= 2120), it is left unchanged.
 */
export function convertAdToBsDate(dateStr?: string | null): string | null {
  if (!dateStr || typeof dateStr !== 'string') return null;

  const trimmed = dateStr.trim();
  const datePart = trimmed.slice(0, 10);
  const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateStr;

  const year = parseInt(match[1], 10);
  // Already in Bikram Sambat range (e.g. 2070 - 2110)
  if (year >= 2060 && year <= 2120) {
    return datePart;
  }

  try {
    const bsDate = ADToBS(datePart);
    return bsDate;
  } catch {
    return dateStr;
  }
}

/**
 * Updates all date fields in the database to Nepali (Bikram Sambat - BS):
 * 1. job_orders.delivery_date
 * 2. job_orders.extra_production_details.orderDate & dueDate
 * 3. employees.joining_date
 */
export async function seedDatabase(): Promise<void> {
  if (!isDatabaseConnected) {
    console.log('ℹ️ [Seed] Skipping Nepali date seed: Database not connected.');
    return;
  }

  console.log('🇳🇵 [Seed] Converting all database dates to Nepali (Bikram Sambat)...');

  try {
    const jobOrderRepo = AppDataSource.getRepository(JobOrderEntity);
    const employeeRepo = AppDataSource.getRepository(EmployeeEntity);

    // 1. Update job orders
    const orders = await jobOrderRepo.find();
    let updatedOrdersCount = 0;

    for (const order of orders) {
      let isModified = false;

      // Convert deliveryDate
      if (order.deliveryDate) {
        const converted = convertAdToBsDate(order.deliveryDate);
        if (converted && converted !== order.deliveryDate) {
          order.deliveryDate = converted;
          isModified = true;
        }
      }

      // Convert extraProductionDetails orderDate and dueDate
      if (order.extraProductionDetails && typeof order.extraProductionDetails === 'object') {
        const extra = { ...order.extraProductionDetails };

        if (extra.orderDate) {
          const convertedOrderDate = convertAdToBsDate(extra.orderDate);
          if (convertedOrderDate && convertedOrderDate !== extra.orderDate) {
            extra.orderDate = convertedOrderDate;
            isModified = true;
          }
        }

        if (extra.dueDate) {
          const convertedDueDate = convertAdToBsDate(extra.dueDate);
          if (convertedDueDate && convertedDueDate !== extra.dueDate) {
            extra.dueDate = convertedDueDate;
            isModified = true;
          }
        }

        if (isModified) {
          order.extraProductionDetails = extra;
        }
      }

      if (isModified) {
        await AppDataSource.transaction(async (manager) => {
          const transactionalOrderRepo = manager.getRepository(JobOrderEntity);
          const lockedOrder = await transactionalOrderRepo.findOne({
            where: { id: order.id },
            lock: { mode: 'pessimistic_write' },
          });
          if (!lockedOrder) return;
          lockedOrder.deliveryDate = order.deliveryDate;
          lockedOrder.extraProductionDetails = order.extraProductionDetails;
          await transactionalOrderRepo.save(lockedOrder);
          const activityRepo = manager.getRepository(OrderActivityEntity);
          await activityRepo.save(activityRepo.create({
            orderId: lockedOrder.id,
            actorUserId: null,
            department: lockedOrder.currentDepartmentCode,
            activityType: 'order_data_normalized',
            message: 'अर्डरका मिति फिल्डहरू विक्रम संवतमा सामान्यीकरण गरियो।',
            fromStatus: lockedOrder.status,
            toStatus: lockedOrder.status,
          }));
        });
        updatedOrdersCount++;
      }
    }

    // 2. Update employees
    const employees = await employeeRepo.find();
    let updatedEmployeesCount = 0;

    for (const employee of employees) {
      if (employee.joiningDate) {
        const converted = convertAdToBsDate(employee.joiningDate);
        if (converted && converted !== employee.joiningDate) {
          employee.joiningDate = converted;
          await employeeRepo.save(employee);
          updatedEmployeesCount++;
        }
      }
    }

    console.log(
      `✅ [Seed] Successfully converted dates to Nepali BS: ${updatedOrdersCount} job order(s), ${updatedEmployeesCount} employee(s).`
    );
  } catch (error: any) {
    console.error('❌ [Seed Error] Failed to convert dates to Nepali:', error.message);
  }
}
