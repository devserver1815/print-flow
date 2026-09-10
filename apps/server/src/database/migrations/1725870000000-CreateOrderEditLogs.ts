import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOrderEditLogs1725870000000 implements MigrationInterface {
  name = 'CreateOrderEditLogs1725870000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "order_edit_logs" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "order_id" UUID NOT NULL,
        "edited_by_user_id" UUID,
        "editor_name" VARCHAR(160),
        "changes" JSONB NOT NULL DEFAULT '[]'::jsonb,
        "snapshot_before" JSONB,
        "snapshot_after" JSONB,
        "notes" TEXT,
        CONSTRAINT "fk_order_edit_logs_order"
          FOREIGN KEY ("order_id") REFERENCES "job_orders"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_order_edit_logs_employee"
          FOREIGN KEY ("edited_by_user_id") REFERENCES "employees"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_order_edit_logs_order_id" ON "order_edit_logs"("order_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_order_edit_logs_created_at" ON "order_edit_logs"("created_at" DESC)`);

    // Backfill missing workflow_template_id on existing orders so they bind to the proper template
    await queryRunner.query(`
      UPDATE "job_orders"
      SET "workflow_template_id" = (
        SELECT "id" FROM "workflow_templates" WHERE "code" = 'item_order' LIMIT 1
      )
      WHERE "workflow_template_id" IS NULL
        AND (
          "extra_production_details"->>'templateType' = 'product-order'
          OR "paper_type" = 'सामान / स्टोर आपूर्ति'
          OR "order_number" LIKE 'PRD%'
        )
    `);

    await queryRunner.query(`
      UPDATE "job_orders"
      SET "workflow_template_id" = (
        SELECT "id" FROM "workflow_templates"
        WHERE "is_default" = true OR "code" = 'general_print'
        ORDER BY "is_default" DESC LIMIT 1
      )
      WHERE "workflow_template_id" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "order_edit_logs"`);
  }
}