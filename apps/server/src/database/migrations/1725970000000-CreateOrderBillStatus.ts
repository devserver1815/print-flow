import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOrderBillStatus1725970000000 implements MigrationInterface {
  name = 'CreateOrderBillStatus1725970000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "order_bill_status" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "order_id" UUID NOT NULL,
        "bill_status" VARCHAR(20) NOT NULL DEFAULT 'not_added',
        "updated_by_user_id" UUID,
        "updated_by_name" VARCHAR(160),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "uq_order_bill_status_order_id" UNIQUE ("order_id"),
        CONSTRAINT "chk_order_bill_status_value" CHECK ("bill_status" IN ('added', 'not_added')),
        CONSTRAINT "fk_order_bill_status_order"
          FOREIGN KEY ("order_id") REFERENCES "job_orders"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_order_bill_status_user"
          FOREIGN KEY ("updated_by_user_id") REFERENCES "employees"("id") ON DELETE SET NULL
      );
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_order_bill_status_status"
      ON "order_bill_status"("bill_status");
    `);

    // Backfill only orders previously marked bill_added = true so existing status is preserved
    await queryRunner.query(`
      INSERT INTO "order_bill_status" ("order_id", "bill_status")
      SELECT "id", 'added'
      FROM "job_orders"
      WHERE "bill_added" = true AND "deleted_at" IS NULL
      ON CONFLICT ("order_id") DO NOTHING;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_order_bill_status_status";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "order_bill_status";`);
  }
}
