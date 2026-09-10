import { MigrationInterface, QueryRunner } from 'typeorm';

export class StrengthenOrderAuditIntegrity1725850000000 implements MigrationInterface {
  name = 'StrengthenOrderAuditIntegrity1725850000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "drafted_lists" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ`);
    await queryRunner.query(`ALTER TABLE "order_activities" ADD COLUMN IF NOT EXISTS "assigned_employee_id" UUID`);

    // Authentication failures are system audit events and do not belong to a job order.
    await queryRunner.query(`ALTER TABLE "order_activities" ALTER COLUMN "order_id" DROP NOT NULL`);

    // Preserve existing history while removing values that cannot satisfy the new references.
    await queryRunner.query(`
      UPDATE "order_activities" activity
      SET "actor_user_id" = NULL
      WHERE "actor_user_id" IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM "employees" employee WHERE employee."id" = activity."actor_user_id")
    `);
    for (const column of ['department', 'from_department', 'to_department']) {
      await queryRunner.query(`
        UPDATE "order_activities" activity
        SET "${column}" = NULL
        WHERE "${column}" IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM "departments" department WHERE department."code" = activity."${column}")
      `);
    }

    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_order_activities_actor_employee') THEN
          ALTER TABLE "order_activities"
          ADD CONSTRAINT "fk_order_activities_actor_employee"
          FOREIGN KEY ("actor_user_id") REFERENCES "employees"("id") ON DELETE RESTRICT;
        END IF;
      END $$
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_order_activities_assigned_employee') THEN
          ALTER TABLE "order_activities"
          ADD CONSTRAINT "fk_order_activities_assigned_employee"
          FOREIGN KEY ("assigned_employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT;
        END IF;
      END $$
    `);
    for (const [column, constraint] of [
      ['department', 'fk_order_activities_department'],
      ['from_department', 'fk_order_activities_from_department'],
      ['to_department', 'fk_order_activities_to_department'],
    ]) {
      await queryRunner.query(`
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '${constraint}') THEN
            ALTER TABLE "order_activities"
            ADD CONSTRAINT "${constraint}"
            FOREIGN KEY ("${column}") REFERENCES "departments"("code")
            ON UPDATE CASCADE ON DELETE SET NULL;
          END IF;
        END $$
      `);
    }

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_order_activities_assigned_employee" ON "order_activities"("assigned_employee_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_order_activities_actor_employee" ON "order_activities"("actor_user_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_order_activities_type_created" ON "order_activities"("activity_type", "created_at")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_order_activities_type_created"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_order_activities_actor_employee"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_order_activities_assigned_employee"`);
    await queryRunner.query(`ALTER TABLE "order_activities" DROP CONSTRAINT IF EXISTS "fk_order_activities_to_department"`);
    await queryRunner.query(`ALTER TABLE "order_activities" DROP CONSTRAINT IF EXISTS "fk_order_activities_from_department"`);
    await queryRunner.query(`ALTER TABLE "order_activities" DROP CONSTRAINT IF EXISTS "fk_order_activities_department"`);
    await queryRunner.query(`ALTER TABLE "order_activities" DROP CONSTRAINT IF EXISTS "fk_order_activities_assigned_employee"`);
    await queryRunner.query(`ALTER TABLE "order_activities" DROP CONSTRAINT IF EXISTS "fk_order_activities_actor_employee"`);
    await queryRunner.query(`DELETE FROM "order_activities" WHERE "order_id" IS NULL`);
    await queryRunner.query(`ALTER TABLE "order_activities" ALTER COLUMN "order_id" SET NOT NULL`);
    await queryRunner.query(`ALTER TABLE "order_activities" DROP COLUMN IF EXISTS "assigned_employee_id"`);
    await queryRunner.query(`ALTER TABLE "drafted_lists" DROP COLUMN IF EXISTS "deleted_at"`);
  }
}
