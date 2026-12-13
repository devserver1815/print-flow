import { MigrationInterface, QueryRunner } from 'typeorm';

export class SimplifyOrderBillStatusTable1725980000000 implements MigrationInterface {
  name = 'SimplifyOrderBillStatusTable1725980000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Drop old constraints and index
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_order_bill_status_status";`);
    await queryRunner.query(`ALTER TABLE "order_bill_status" DROP CONSTRAINT IF EXISTS "fk_order_bill_status_user";`);
    await queryRunner.query(`ALTER TABLE "order_bill_status" DROP CONSTRAINT IF EXISTS "fk_order_bill_status_order";`);
    await queryRunner.query(`ALTER TABLE "order_bill_status" DROP CONSTRAINT IF EXISTS "uq_order_bill_status_order_id";`);
    await queryRunner.query(`ALTER TABLE "order_bill_status" DROP CONSTRAINT IF EXISTS "chk_order_bill_status_value";`);
    await queryRunner.query(`ALTER TABLE "order_bill_status" DROP CONSTRAINT IF EXISTS "order_bill_status_pkey";`);

    // 2. Preserve existing records by migrating id = order_id (referencing job_orders.id)
    await queryRunner.query(`UPDATE "order_bill_status" SET "id" = "order_id" WHERE "order_id" IS NOT NULL;`);
    await queryRunner.query(`ALTER TABLE "order_bill_status" ALTER COLUMN "id" DROP DEFAULT;`);

    // 3. Rename bill_status -> status
    await queryRunner.query(`ALTER TABLE "order_bill_status" RENAME COLUMN "bill_status" TO "status";`);

    // 4. Remove unnecessary columns
    await queryRunner.query(`
      ALTER TABLE "order_bill_status"
        DROP COLUMN IF EXISTS "order_id",
        DROP COLUMN IF EXISTS "updated_by_user_id",
        DROP COLUMN IF EXISTS "updated_by_name",
        DROP COLUMN IF EXISTS "created_at";
    `);

    // 5. Add Primary Key, Foreign Key to job_orders.id, and CHECK constraint on status
    await queryRunner.query(`
      ALTER TABLE "order_bill_status"
        ADD CONSTRAINT "order_bill_status_pkey" PRIMARY KEY ("id"),
        ADD CONSTRAINT "fk_order_bill_status_job_order"
          FOREIGN KEY ("id") REFERENCES "job_orders"("id") ON DELETE CASCADE,
        ADD CONSTRAINT "chk_order_bill_status_value"
          CHECK ("status" IN ('added', 'not_added'));
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_order_bill_status_status"
      ON "order_bill_status"("status");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_order_bill_status_status";`);
    await queryRunner.query(`ALTER TABLE "order_bill_status" DROP CONSTRAINT IF EXISTS "chk_order_bill_status_value";`);
    await queryRunner.query(`ALTER TABLE "order_bill_status" DROP CONSTRAINT IF EXISTS "fk_order_bill_status_job_order";`);
    await queryRunner.query(`ALTER TABLE "order_bill_status" DROP CONSTRAINT IF EXISTS "order_bill_status_pkey";`);

    await queryRunner.query(`
      ALTER TABLE "order_bill_status"
        ADD COLUMN IF NOT EXISTS "order_id" UUID,
        ADD COLUMN IF NOT EXISTS "updated_by_user_id" UUID,
        ADD COLUMN IF NOT EXISTS "updated_by_name" VARCHAR(160),
        ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW();
    `);
    await queryRunner.query(`UPDATE "order_bill_status" SET "order_id" = "id" WHERE "order_id" IS NULL;`);
    await queryRunner.query(`ALTER TABLE "order_bill_status" ALTER COLUMN "order_id" SET NOT NULL;`);
    await queryRunner.query(`ALTER TABLE "order_bill_status" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();`);
    await queryRunner.query(`ALTER TABLE "order_bill_status" RENAME COLUMN "status" TO "bill_status";`);

    await queryRunner.query(`
      ALTER TABLE "order_bill_status"
        ADD CONSTRAINT "order_bill_status_pkey" PRIMARY KEY ("id"),
        ADD CONSTRAINT "uq_order_bill_status_order_id" UNIQUE ("order_id"),
        ADD CONSTRAINT "chk_order_bill_status_value" CHECK ("bill_status" IN ('added', 'not_added')),
        ADD CONSTRAINT "fk_order_bill_status_order"
          FOREIGN KEY ("order_id") REFERENCES "job_orders"("id") ON DELETE CASCADE,
        ADD CONSTRAINT "fk_order_bill_status_user"
          FOREIGN KEY ("updated_by_user_id") REFERENCES "employees"("id") ON DELETE SET NULL;
    `);
  }
}
