import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration: Drop monthly_base_salary and hourly_rate from employees table.
 * Salary and payroll calculation fields are removed per user requirements.
 */
export class DropEmployeeSalaryFields1725740000000 implements MigrationInterface {
  name = 'DropEmployeeSalaryFields1725740000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "employees" DROP COLUMN IF EXISTS "monthly_base_salary";`);
    await queryRunner.query(`ALTER TABLE "employees" DROP COLUMN IF EXISTS "hourly_rate";`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "employees" 
      ADD COLUMN IF NOT EXISTS "monthly_base_salary" NUMERIC(12, 2) NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS "hourly_rate" NUMERIC(10, 2) NOT NULL DEFAULT 0;
    `);
  }
}
