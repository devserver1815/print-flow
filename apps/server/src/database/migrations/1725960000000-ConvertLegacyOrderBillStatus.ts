import { MigrationInterface, QueryRunner } from 'typeorm';

/** Carries legacy attachment presence into the manual status without deleting bill data. */
export class ConvertLegacyOrderBillStatus1725960000000 implements MigrationInterface {
  name = 'ConvertLegacyOrderBillStatus1725960000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "job_orders"
      ADD COLUMN IF NOT EXISTS "bill_added" boolean NOT NULL DEFAULT false
    `);
    await queryRunner.query(`
      DO $$
      BEGIN
        IF to_regclass('public.job_order_bills') IS NOT NULL THEN
          UPDATE "job_orders" AS orders
          SET "bill_added" = true
          WHERE EXISTS (
            SELECT 1 FROM "job_order_bills" AS bills
            WHERE bills."order_id" = orders."id"
              AND bills."deleted_at" IS NULL
          );
          -- Drop only an empty legacy table. Preserve any uploaded records if present.
          IF NOT EXISTS (SELECT 1 FROM "job_order_bills") THEN
            DROP TABLE "job_order_bills";
          END IF;
        END IF;
      END $$
    `);
  }

  public async down(): Promise<void> {
    // Keep per-order status and any pre-existing legacy attachment records.
  }
}
