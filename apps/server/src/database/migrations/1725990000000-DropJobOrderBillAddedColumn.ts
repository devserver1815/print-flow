import { MigrationInterface, QueryRunner } from 'typeorm';

export class DropJobOrderBillAddedColumn1725990000000 implements MigrationInterface {
  name = 'DropJobOrderBillAddedColumn1725990000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Preserve any remaining bill_added = true status into order_bill_status before dropping the duplicate column
    await queryRunner.query(`
      INSERT INTO "order_bill_status" ("id", "status", "updated_at")
      SELECT "id", 'added', NOW()
      FROM "job_orders"
      WHERE "bill_added" = true AND "deleted_at" IS NULL
      ON CONFLICT ("id") DO NOTHING;
    `);

    await queryRunner.query(`ALTER TABLE "job_orders" DROP COLUMN IF EXISTS "bill_added";`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "job_orders"
      ADD COLUMN IF NOT EXISTS "bill_added" BOOLEAN NOT NULL DEFAULT false;
    `);

    await queryRunner.query(`
      UPDATE "job_orders" j
      SET "bill_added" = (obs."status" = 'added')
      FROM "order_bill_status" obs
      WHERE obs."id" = j."id";
    `);
  }
}
