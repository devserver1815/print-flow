import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration: Drop payroll-specific tables (timecards & salary_payouts).
 * The `employees` table is intentionally KEPT — it is the staff directory
 * used by RBAC, job-order assignment, and the Settings → Staff UI.
 */
export class DropPayrollTables1725720000000 implements MigrationInterface {
  name = 'DropPayrollTables1725720000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "salary_payouts" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "timecards" CASCADE;`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Re-create timecards
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "timecards" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "employee_id" VARCHAR(50) NOT NULL,
        "employee_name" VARCHAR(255) NOT NULL,
        "date" DATE NOT NULL,
        "status" VARCHAR(50) NOT NULL DEFAULT 'उपस्थित',
        "overtime_hours" NUMERIC(5, 2) NOT NULL DEFAULT 0
      );
    `);

    // Re-create salary_payouts
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "salary_payouts" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "employee_id" VARCHAR(50) NOT NULL,
        "month_year_nepali" VARCHAR(50) NOT NULL,
        "base_salary" NUMERIC(12, 2) NOT NULL,
        "allowances" NUMERIC(12, 2) NOT NULL DEFAULT 0,
        "deductions" NUMERIC(12, 2) NOT NULL DEFAULT 0,
        "net_salary" NUMERIC(12, 2) NOT NULL,
        "payout_date" DATE NOT NULL,
        "payment_method" VARCHAR(50) NOT NULL DEFAULT 'बैंक ट्रान्सफर'
      );
    `);
  }
}
