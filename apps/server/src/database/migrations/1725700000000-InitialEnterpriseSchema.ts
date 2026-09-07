import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialEnterpriseSchema1725700000000 implements MigrationInterface {
  name = 'InitialEnterpriseSchema1725700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Refinement 2: Use native pgcrypto or gen_random_uuid()
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto";`);

    // 1. Departments Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "departments" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "code" VARCHAR(64) NOT NULL UNIQUE,
        "name_nepali" VARCHAR(120) NOT NULL,
        "icon_key" VARCHAR(64) NOT NULL DEFAULT 'layers-3',
        "color" VARCHAR(20) NOT NULL DEFAULT '#0d9488',
        "head_user_id" UUID,
        "sort_order" INT NOT NULL DEFAULT 0,
        "is_active" BOOLEAN NOT NULL DEFAULT true,
        "archived_at" TIMESTAMPTZ
      );
    `);

    // 2. Employees Table (with Refinement 3: password_hash)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "employees" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "employee_code" VARCHAR(50) NOT NULL UNIQUE,
        "name_nepali" VARCHAR(255) NOT NULL,
        "email" VARCHAR(320) UNIQUE,
        "phone" VARCHAR(50) NOT NULL,
        "department_id" UUID REFERENCES "departments"("id") ON DELETE SET NULL,
        "designation_nepali" VARCHAR(150) NOT NULL,
        "role" VARCHAR(64) NOT NULL DEFAULT 'design',
        "password_hash" VARCHAR,
        "monthly_base_salary" NUMERIC(12, 2) NOT NULL DEFAULT 0,
        "hourly_rate" NUMERIC(10, 2) NOT NULL DEFAULT 0,
        "joining_date" DATE,
        "is_active" BOOLEAN NOT NULL DEFAULT true
      );
    `);

    // 3. Customers Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "customers" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "company_name" VARCHAR(180),
        "contact_person" VARCHAR(160) NOT NULL,
        "pan" VARCHAR(64),
        "mobile" VARCHAR(80),
        "email" VARCHAR(320),
        "address" TEXT
      );
      CREATE INDEX IF NOT EXISTS "idx_customers_company" ON "customers"("company_name");
      CREATE INDEX IF NOT EXISTS "idx_customers_contact" ON "customers"("contact_person");
      CREATE INDEX IF NOT EXISTS "idx_customers_pan" ON "customers"("pan");
      CREATE INDEX IF NOT EXISTS "idx_customers_mobile" ON "customers"("mobile");
    `);

    // 4. Measurement Units Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "measurement_units" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "name_nepali" VARCHAR(100) NOT NULL UNIQUE,
        "abbreviation" VARCHAR(24) NOT NULL,
        "sort_order" INT NOT NULL DEFAULT 0,
        "is_active" BOOLEAN NOT NULL DEFAULT true
      );
    `);

    // 5. Production Machines Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "production_machines" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "name_nepali" VARCHAR(120) NOT NULL UNIQUE,
        "model" VARCHAR(64),
        "is_active" BOOLEAN NOT NULL DEFAULT true
      );
    `);

    // 6. Workflow Templates Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "workflow_templates" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "code" VARCHAR(80) NOT NULL UNIQUE,
        "name_nepali" VARCHAR(160) NOT NULL,
        "description" TEXT,
        "is_active" BOOLEAN NOT NULL DEFAULT true,
        "is_default" BOOLEAN NOT NULL DEFAULT false
      );
    `);

    // 7. Workflow Template Steps Table (Refinement 5: required_role)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "workflow_template_steps" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "workflow_template_id" UUID NOT NULL REFERENCES "workflow_templates"("id") ON DELETE CASCADE,
        "department_id" UUID NOT NULL REFERENCES "departments"("id") ON DELETE RESTRICT,
        "required_role" VARCHAR(64) NOT NULL DEFAULT 'admin',
        "sort_order" INT NOT NULL DEFAULT 10
      );
      CREATE INDEX IF NOT EXISTS "idx_template_steps_sort" ON "workflow_template_steps"("workflow_template_id", "sort_order");
    `);

    // 8. Order Types Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "order_types" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "code" VARCHAR(80) NOT NULL UNIQUE,
        "name_nepali" VARCHAR(160) NOT NULL,
        "nature" VARCHAR(120) NOT NULL,
        "form_key" VARCHAR(80) NOT NULL DEFAULT 'print',
        "form_schema" JSONB NOT NULL DEFAULT '{}',
        "workflow_template_id" UUID REFERENCES "workflow_templates"("id") ON DELETE SET NULL,
        "is_active" BOOLEAN NOT NULL DEFAULT true,
        "is_default" BOOLEAN NOT NULL DEFAULT false
      );
    `);

    // 9. Job Orders Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "job_orders" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "order_number" VARCHAR(50) NOT NULL UNIQUE,
        "tracking_code" VARCHAR(64) NOT NULL UNIQUE,
        "order_type_id" UUID REFERENCES "order_types"("id") ON DELETE SET NULL,
        "workflow_template_id" UUID REFERENCES "workflow_templates"("id") ON DELETE SET NULL,
        "customer_id" UUID REFERENCES "customers"("id") ON DELETE SET NULL,
        "job_title" VARCHAR(255) NOT NULL,
        "customer_name" VARCHAR(255) NOT NULL,
        "phone" VARCHAR(50),
        "paper_type" VARCHAR(100) NOT NULL,
        "quantity" INT NOT NULL DEFAULT 1,
        "unit_price" NUMERIC(12, 2) NOT NULL DEFAULT 0,
        "total_price" NUMERIC(12, 2) NOT NULL DEFAULT 0,
        "stage" VARCHAR(50) NOT NULL DEFAULT 'नयाँ',
        "current_department_code" VARCHAR(64) NOT NULL DEFAULT 'design',
        "status" VARCHAR(50) NOT NULL DEFAULT 'open',
        "priority" VARCHAR(50) NOT NULL DEFAULT 'standard',
        "delivery_date" DATE,
        "production_items" JSONB,
        "extra_production_details" JSONB,
        "assigned_to_employee_id" UUID REFERENCES "employees"("id") ON DELETE SET NULL,
        "notes" TEXT
      );
      CREATE INDEX IF NOT EXISTS "idx_job_orders_dept_status" ON "job_orders"("current_department_code", "status");
      CREATE INDEX IF NOT EXISTS "idx_job_orders_tracking" ON "job_orders"("tracking_code");
    `);

    // 10. Order Activities Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "order_activities" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "order_id" UUID NOT NULL REFERENCES "job_orders"("id") ON DELETE CASCADE,
        "actor_user_id" UUID,
        "actor_name" VARCHAR(160),
        "department" VARCHAR(64),
        "activity_type" VARCHAR(60) NOT NULL,
        "message" TEXT NOT NULL,
        "from_department" VARCHAR(64),
        "to_department" VARCHAR(64),
        "from_status" VARCHAR(50),
        "to_status" VARCHAR(50)
      );
      CREATE INDEX IF NOT EXISTS "idx_order_activities_order" ON "order_activities"("order_id", "created_at");
    `);

    // 11. Paper Stocks Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "paper_stocks" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "paper_name" VARCHAR(255) NOT NULL,
        "gsm" INT NOT NULL,
        "sheet_size" VARCHAR(50) NOT NULL,
        "reams_available" NUMERIC(10, 2) NOT NULL DEFAULT 0,
        "min_threshold" NUMERIC(10, 2) NOT NULL DEFAULT 10,
        "rate_per_ream" NUMERIC(12, 2) NOT NULL DEFAULT 0,
        "status" VARCHAR(50) NOT NULL DEFAULT 'पर्याप्त'
      );
    `);

    // 12. Accounts Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "accounts" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "account_number" VARCHAR(50) NOT NULL UNIQUE,
        "name_nepali" VARCHAR(255) NOT NULL,
        "type" VARCHAR(50) NOT NULL,
        "balance" NUMERIC(14, 2) NOT NULL DEFAULT 0
      );
    `);

    // 13. Invoices Table (13% VAT)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "invoices" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "invoice_number" VARCHAR(50) NOT NULL UNIQUE,
        "customer_name" VARCHAR(255) NOT NULL,
        "job_order_id" VARCHAR(50),
        "subtotal" NUMERIC(12, 2) NOT NULL DEFAULT 0,
        "vat_amount" NUMERIC(12, 2) NOT NULL DEFAULT 0,
        "grand_total" NUMERIC(12, 2) NOT NULL DEFAULT 0,
        "payment_status" VARCHAR(50) NOT NULL DEFAULT 'बाँकी'
      );
    `);

    // 14. Journal Entries Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "journal_entries" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "entry_number" VARCHAR(50) NOT NULL UNIQUE,
        "date" DATE NOT NULL,
        "description_nepali" VARCHAR(500) NOT NULL,
        "debit_account_id" VARCHAR(50) NOT NULL,
        "credit_account_id" VARCHAR(50) NOT NULL,
        "amount" NUMERIC(12, 2) NOT NULL DEFAULT 0
      );
    `);

    // 15. Timecards Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "timecards" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "employee_id" VARCHAR(50) NOT NULL,
        "employee_name" VARCHAR(255) NOT NULL,
        "date" DATE NOT NULL,
        "status" VARCHAR(50) NOT NULL DEFAULT 'उपस्थित',
        "overtime_hours" NUMERIC(5, 2) NOT NULL DEFAULT 0
      );
    `);

    // 16. Salary Payouts Table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "salary_payouts" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "employee_id" VARCHAR(50) NOT NULL,
        "month_year_nepali" VARCHAR(50) NOT NULL,
        "base_salary" NUMERIC(12, 2) NOT NULL,
        "allowances" NUMERIC(12, 2) NOT NULL DEFAULT 0,
        "deductions" NUMERIC(12, 2) NOT NULL DEFAULT 0,
        "net_salary" NUMERIC(12, 2) NOT NULL,
        "payout_date" DATE NOT NULL,
        "payment_method" VARCHAR(50) NOT NULL DEFAULT 'बैंक ट्रान्सफर'
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "salary_payouts" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "timecards" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "journal_entries" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "invoices" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "accounts" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "paper_stocks" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "order_activities" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "job_orders" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "order_types" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "workflow_template_steps" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "workflow_templates" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "production_machines" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "measurement_units" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "customers" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "employees" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "departments" CASCADE;`);
  }
}
