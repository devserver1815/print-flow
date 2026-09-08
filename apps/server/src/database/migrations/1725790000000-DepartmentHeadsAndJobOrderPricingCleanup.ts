import { MigrationInterface, QueryRunner } from 'typeorm';

export class DepartmentHeadsAndJobOrderPricingCleanup1725790000000 implements MigrationInterface {
  name = 'DepartmentHeadsAndJobOrderPricingCleanup1725790000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "departments" DROP COLUMN IF EXISTS "color"');
    await queryRunner.query('ALTER TABLE "job_orders" DROP COLUMN IF EXISTS "unit_price"');
    await queryRunner.query('ALTER TABLE "job_orders" DROP COLUMN IF EXISTS "total_price"');
  }
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "departments" ADD COLUMN IF NOT EXISTS "color" varchar(20) NOT NULL DEFAULT \'#0d9488\'');
    await queryRunner.query('ALTER TABLE "job_orders" ADD COLUMN IF NOT EXISTS "unit_price" numeric(12,2) NOT NULL DEFAULT 0');
    await queryRunner.query('ALTER TABLE "job_orders" ADD COLUMN IF NOT EXISTS "total_price" numeric(12,2) NOT NULL DEFAULT 0');
  }
}
