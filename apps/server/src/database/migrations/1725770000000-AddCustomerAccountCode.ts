import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCustomerAccountCode1725770000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "account_code" varchar(100)');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS "IDX_customers_account_code" ON "customers" ("account_code")');
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_customers_account_code"');
    await queryRunner.query('ALTER TABLE "customers" DROP COLUMN IF EXISTS "account_code"');
  }
}
