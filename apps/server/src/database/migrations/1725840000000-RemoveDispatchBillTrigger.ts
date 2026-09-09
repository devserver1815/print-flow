import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveDispatchBillTrigger1725840000000 implements MigrationInterface {
  name = 'RemoveDispatchBillTrigger1725840000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "workflow_templates" DROP COLUMN IF EXISTS "dispatch_bill_trigger"`
    );
    await queryRunner.query(
      `ALTER TABLE "job_orders" DROP COLUMN IF EXISTS "dispatch_bill_trigger"`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "job_orders" ADD COLUMN IF NOT EXISTS "dispatch_bill_trigger" varchar(50) NOT NULL DEFAULT 'delivery'`
    );
    await queryRunner.query(
      `ALTER TABLE "workflow_templates" ADD COLUMN IF NOT EXISTS "dispatch_bill_trigger" varchar(50) NOT NULL DEFAULT 'delivery'`
    );
  }
}
