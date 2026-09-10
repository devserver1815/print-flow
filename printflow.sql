-- PrintFlow order-audit integrity upgrade.
-- The TypeORM equivalent is migration 1725850000000-StrengthenOrderAuditIntegrity.
-- Apply through `npm run migrate`; this file is provided for reviewed/manual PostgreSQL deployment.

BEGIN;

ALTER TABLE "drafted_lists" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ;
ALTER TABLE "order_activities" ADD COLUMN IF NOT EXISTS "assigned_employee_id" UUID;
ALTER TABLE "order_activities" ALTER COLUMN "order_id" DROP NOT NULL;

UPDATE "order_activities" activity
SET "actor_user_id" = NULL
WHERE "actor_user_id" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "employees" employee WHERE employee."id" = activity."actor_user_id");

UPDATE "order_activities" activity SET "department" = NULL
WHERE "department" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "departments" department WHERE department."code" = activity."department");
UPDATE "order_activities" activity SET "from_department" = NULL
WHERE "from_department" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "departments" department WHERE department."code" = activity."from_department");
UPDATE "order_activities" activity SET "to_department" = NULL
WHERE "to_department" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "departments" department WHERE department."code" = activity."to_department");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_order_activities_actor_employee') THEN
    ALTER TABLE "order_activities" ADD CONSTRAINT "fk_order_activities_actor_employee"
      FOREIGN KEY ("actor_user_id") REFERENCES "employees"("id") ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_order_activities_assigned_employee') THEN
    ALTER TABLE "order_activities" ADD CONSTRAINT "fk_order_activities_assigned_employee"
      FOREIGN KEY ("assigned_employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_order_activities_department') THEN
    ALTER TABLE "order_activities" ADD CONSTRAINT "fk_order_activities_department"
      FOREIGN KEY ("department") REFERENCES "departments"("code") ON UPDATE CASCADE ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_order_activities_from_department') THEN
    ALTER TABLE "order_activities" ADD CONSTRAINT "fk_order_activities_from_department"
      FOREIGN KEY ("from_department") REFERENCES "departments"("code") ON UPDATE CASCADE ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_order_activities_to_department') THEN
    ALTER TABLE "order_activities" ADD CONSTRAINT "fk_order_activities_to_department"
      FOREIGN KEY ("to_department") REFERENCES "departments"("code") ON UPDATE CASCADE ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "idx_order_activities_assigned_employee"
  ON "order_activities"("assigned_employee_id");
CREATE INDEX IF NOT EXISTS "idx_order_activities_actor_employee"
  ON "order_activities"("actor_user_id");
CREATE INDEX IF NOT EXISTS "idx_order_activities_type_created"
  ON "order_activities"("activity_type", "created_at");

-- Parent/child batches let one order remain active while a completed portion
-- proceeds to the next workflow department.
ALTER TABLE "job_orders" ALTER COLUMN "order_number" TYPE VARCHAR(100);
ALTER TABLE "job_orders" ALTER COLUMN "tracking_code" TYPE VARCHAR(100);
ALTER TABLE "job_orders" ADD COLUMN IF NOT EXISTS "parent_order_id" UUID;
ALTER TABLE "job_orders" ADD COLUMN IF NOT EXISTS "is_partial" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "job_orders" ADD COLUMN IF NOT EXISTS "batch_suffix" VARCHAR(20);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_job_orders_parent_order') THEN
    ALTER TABLE "job_orders" ADD CONSTRAINT "fk_job_orders_parent_order"
      FOREIGN KEY ("parent_order_id") REFERENCES "job_orders"("id") ON DELETE RESTRICT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "idx_job_orders_parent_order"
  ON "job_orders"("parent_order_id");
CREATE UNIQUE INDEX IF NOT EXISTS "uq_job_orders_parent_batch_suffix"
  ON "job_orders"("parent_order_id", "batch_suffix")
  WHERE "parent_order_id" IS NOT NULL;

UPDATE "job_orders" job
SET "stage" = department."name_nepali"
FROM "departments" department
WHERE job."current_department_code" = department."code"
  AND department."code" = 'delivery'
  AND job."status" <> 'completed';

COMMIT;
