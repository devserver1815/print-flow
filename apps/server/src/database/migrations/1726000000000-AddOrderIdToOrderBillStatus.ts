import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOrderIdToOrderBillStatus1726000000000 implements MigrationInterface {
  name = 'AddOrderIdToOrderBillStatus1726000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "order_bill_status"
      ADD COLUMN IF NOT EXISTS "order_id" UUID;
    `);

    // Backfill existing rows (where id currently holds job_orders.id)
    await queryRunner.query(`
      UPDATE "order_bill_status"
      SET "order_id" = "id"
      WHERE "order_id" IS NULL;
    `);

    // Restore default UUID generation on id and move FK from id to order_id
    await queryRunner.query(`
      ALTER TABLE "order_bill_status"
      DROP CONSTRAINT IF EXISTS "fk_order_bill_status_job_order";
    `);
    await queryRunner.query(`
      ALTER TABLE "order_bill_status"
      ALTER COLUMN "id" SET DEFAULT gen_random_uuid(),
      ALTER COLUMN "order_id" SET NOT NULL;
    `);
    await queryRunner.query(`
      ALTER TABLE "order_bill_status"
      ADD CONSTRAINT "uq_order_bill_status_order_id" UNIQUE ("order_id"),
      ADD CONSTRAINT "fk_order_bill_status_order"
        FOREIGN KEY ("order_id") REFERENCES "job_orders"("id") ON DELETE CASCADE;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "order_bill_status"
      DROP CONSTRAINT IF EXISTS "fk_order_bill_status_order",
      DROP CONSTRAINT IF EXISTS "uq_order_bill_status_order_id";
    `);
    await queryRunner.query(`
      ALTER TABLE "order_bill_status"
      DROP COLUMN IF EXISTS "order_id";
    `);
    await queryRunner.query(`
      ALTER TABLE "order_bill_status"
      ALTER COLUMN "id" DROP DEFAULT,
      ADD CONSTRAINT "fk_order_bill_status_job_order"
        FOREIGN KEY ("id") REFERENCES "job_orders"("id") ON DELETE CASCADE;
    `);
  }
}
