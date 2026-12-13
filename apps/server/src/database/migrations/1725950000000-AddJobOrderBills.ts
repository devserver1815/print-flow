import { MigrationInterface, QueryRunner } from 'typeorm';

/** Adds the manual per-order bill status; no bill documents are stored. */
export class AddJobOrderBills1725950000000 implements MigrationInterface {
  name = 'AddJobOrderBills1725950000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "job_orders"
      ADD COLUMN IF NOT EXISTS "bill_added" boolean NOT NULL DEFAULT false
    `);
  }

  public async down(): Promise<void> {
    // Keep the manual status when rolling back to avoid losing order metadata.
  }
}
