import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmployeeAccountCode1725760000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "account_code" varchar(100)');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "employees" DROP COLUMN IF EXISTS "account_code"');
  }
}
