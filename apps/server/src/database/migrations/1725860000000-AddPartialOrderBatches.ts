import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPartialOrderBatches1725860000000 implements MigrationInterface {
  name = 'AddPartialOrderBatches1725860000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "job_orders" ALTER COLUMN "order_number" TYPE VARCHAR(100)`);
    await queryRunner.query(`ALTER TABLE "job_orders" ALTER COLUMN "tracking_code" TYPE VARCHAR(100)`);
    await queryRunner.query(`ALTER TABLE "job_orders" ADD COLUMN IF NOT EXISTS "parent_order_id" UUID`);
    await queryRunner.query(`ALTER TABLE "job_orders" ADD COLUMN IF NOT EXISTS "is_partial" BOOLEAN NOT NULL DEFAULT false`);
    await queryRunner.query(`ALTER TABLE "job_orders" ADD COLUMN IF NOT EXISTS "batch_suffix" VARCHAR(20)`);
    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_job_orders_parent_order') THEN
          ALTER TABLE "job_orders"
          ADD CONSTRAINT "fk_job_orders_parent_order"
          FOREIGN KEY ("parent_order_id") REFERENCES "job_orders"("id") ON DELETE RESTRICT;
        END IF;
      END $$
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_job_orders_parent_order" ON "job_orders"("parent_order_id")`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "uq_job_orders_parent_batch_suffix" ON "job_orders"("parent_order_id", "batch_suffix") WHERE "parent_order_id" IS NOT NULL`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_job_orders_parent_batch_suffix"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_job_orders_parent_order"`);
    await queryRunner.query(`ALTER TABLE "job_orders" DROP CONSTRAINT IF EXISTS "fk_job_orders_parent_order"`);
    await queryRunner.query(`ALTER TABLE "job_orders" DROP COLUMN IF EXISTS "batch_suffix"`);
    await queryRunner.query(`ALTER TABLE "job_orders" DROP COLUMN IF EXISTS "is_partial"`);
    await queryRunner.query(`ALTER TABLE "job_orders" DROP COLUMN IF EXISTS "parent_order_id"`);
  }
}
