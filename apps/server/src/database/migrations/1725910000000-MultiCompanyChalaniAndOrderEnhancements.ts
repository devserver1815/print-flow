import { MigrationInterface, QueryRunner } from 'typeorm';

export class MultiCompanyChalaniAndOrderEnhancements1725910000000 implements MigrationInterface {
  name = 'MultiCompanyChalaniAndOrderEnhancements1725910000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Create companies table for multi-company separation
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "companies" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "name" VARCHAR(160) NOT NULL,
        "name_en" VARCHAR(160),
        "code" VARCHAR(64) UNIQUE,
        "pan" VARCHAR(64),
        "vat" VARCHAR(64),
        "address" TEXT,
        "dispatch_from" VARCHAR(160),
        "phone" VARCHAR(64),
        "email" VARCHAR(120),
        "website" VARCHAR(120),
        "authorized_signatory_name" VARCHAR(160),
        "dispatch_prefix" VARCHAR(64) NOT NULL DEFAULT 'DB-२०८१-',
        "dispatch_suffix" VARCHAR(64) NOT NULL DEFAULT '',
        "dispatch_sn_pad" INT NOT NULL DEFAULT 3,
        "dispatch_terms" TEXT,
        "is_default" BOOLEAN NOT NULL DEFAULT false,
        "is_active" BOOLEAN NOT NULL DEFAULT true
      );
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_companies_name" ON "companies"("name");`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_companies_deleted_at" ON "companies"("deleted_at");`);

    // 2. Create company_metadata table (company-isolated key-value pairs)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "company_metadata" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "company_id" UUID NOT NULL,
        "key" VARCHAR(100) NOT NULL,
        "value" TEXT,
        CONSTRAINT "fk_company_metadata_company"
          FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE,
        CONSTRAINT "uq_company_metadata_company_key"
          UNIQUE ("company_id", "key")
      );
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_company_metadata_company_id" ON "company_metadata"("company_id");`);

    // 3. Create company_chalani_sequences table (independent sequential Chalani per company)
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "company_chalani_sequences" (
        "company_id" UUID PRIMARY KEY,
        "last_number" INT NOT NULL DEFAULT 0,
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        CONSTRAINT "fk_company_chalani_company"
          FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE
      );
    `);

    // 4. Add owner_name and owner_id to legacy production_machines table
    await queryRunner.query(`
      ALTER TABLE "production_machines"
        ADD COLUMN IF NOT EXISTS "owner_name" VARCHAR(160),
        ADD COLUMN IF NOT EXISTS "owner_id" UUID;
    `);

    // 5. Add assigned_to_name and company_id to job_orders
    await queryRunner.query(`
      ALTER TABLE "job_orders"
        ADD COLUMN IF NOT EXISTS "assigned_to_name" VARCHAR(160),
        ADD COLUMN IF NOT EXISTS "company_id" UUID;
    `);
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'fk_job_orders_company'
        ) THEN
          ALTER TABLE "job_orders"
            ADD CONSTRAINT "fk_job_orders_company"
            FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL;
        END IF;
      END $$;
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_job_orders_company_id" ON "job_orders"("company_id");`);

    // 6. Update dispatch_orders: add company_id, chalani_seq, and scope dispatch_number uniqueness per company
    await queryRunner.query(`
      ALTER TABLE "dispatch_orders"
        ADD COLUMN IF NOT EXISTS "company_id" UUID,
        ADD COLUMN IF NOT EXISTS "chalani_seq" INT;
    `);
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'fk_dispatch_orders_company'
        ) THEN
          ALTER TABLE "dispatch_orders"
            ADD CONSTRAINT "fk_dispatch_orders_company"
            FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL;
        END IF;
      END $$;
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_dispatch_orders_company_id" ON "dispatch_orders"("company_id");`);

    // Drop global unique constraint on dispatch_orders.dispatch_number so different companies can each start at 1
    await queryRunner.query(`
      DO $$
      DECLARE
        con_name text;
      BEGIN
        SELECT c.conname INTO con_name
        FROM pg_constraint c
        JOIN pg_class t ON c.conrelid = t.oid
        JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
        WHERE t.relname = 'dispatch_orders'
          AND c.contype = 'u'
          AND a.attname = 'dispatch_number'
        LIMIT 1;
        IF con_name IS NOT NULL THEN
          EXECUTE format('ALTER TABLE "dispatch_orders" DROP CONSTRAINT %I', con_name);
        END IF;
      END $$;
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_dispatch_orders_company_number"
      ON "dispatch_orders"("company_id", "dispatch_number")
      WHERE "company_id" IS NOT NULL AND "deleted_at" IS NULL;
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_dispatch_orders_legacy_number"
      ON "dispatch_orders"("dispatch_number")
      WHERE "company_id" IS NULL AND "deleted_at" IS NULL;
    `);

    // 7. Seed default company from existing company_info if companies table is empty
    await queryRunner.query(`
      DO $$
      DECLARE
        existing_count INT;
        new_company_id UUID;
        v_name TEXT;
        v_name_en TEXT;
        v_address TEXT;
        v_dispatch_from TEXT;
        v_pan TEXT;
        v_vat TEXT;
        v_phone TEXT;
        v_email TEXT;
        v_website TEXT;
        v_sig TEXT;
        v_prefix TEXT;
        v_suffix TEXT;
        v_pad INT;
        v_terms TEXT;
        v_seq_val INT := 0;
        v_is_called BOOLEAN := false;
      BEGIN
        SELECT COUNT(*) INTO existing_count FROM "companies" WHERE "deleted_at" IS NULL;
        IF existing_count = 0 THEN
          SELECT "value" INTO v_name FROM "company_info" WHERE "key" = 'company_name' LIMIT 1;
          SELECT "value" INTO v_name_en FROM "company_info" WHERE "key" = 'company_name_en' LIMIT 1;
          SELECT "value" INTO v_address FROM "company_info" WHERE "key" = 'address' LIMIT 1;
          SELECT "value" INTO v_dispatch_from FROM "company_info" WHERE "key" = 'dispatch_from' LIMIT 1;
          SELECT "value" INTO v_pan FROM "company_info" WHERE "key" = 'pan' LIMIT 1;
          SELECT "value" INTO v_vat FROM "company_info" WHERE "key" = 'vat' LIMIT 1;
          SELECT "value" INTO v_phone FROM "company_info" WHERE "key" = 'phone' LIMIT 1;
          SELECT "value" INTO v_email FROM "company_info" WHERE "key" = 'email' LIMIT 1;
          SELECT "value" INTO v_website FROM "company_info" WHERE "key" = 'website' LIMIT 1;
          SELECT "value" INTO v_sig FROM "company_info" WHERE "key" = 'authorized_signatory_name' LIMIT 1;
          SELECT "value" INTO v_prefix FROM "company_info" WHERE "key" = 'dispatch_prefix' LIMIT 1;
          SELECT "value" INTO v_suffix FROM "company_info" WHERE "key" = 'dispatch_suffix' LIMIT 1;
          SELECT NULLIF(regexp_replace(COALESCE("value", '3'), '[^0-9]', '', 'g'), '')::INT INTO v_pad FROM "company_info" WHERE "key" = 'dispatch_sn_pad' LIMIT 1;
          SELECT "value" INTO v_terms FROM "company_info" WHERE "key" = 'dispatch_terms' LIMIT 1;

          INSERT INTO "companies" (
            "name", "name_en", "code", "address", "dispatch_from", "pan", "vat",
            "phone", "email", "website", "authorized_signatory_name",
            "dispatch_prefix", "dispatch_suffix", "dispatch_sn_pad", "dispatch_terms",
            "is_default", "is_active"
          ) VALUES (
            COALESCE(NULLIF(v_name, ''), 'प्रिन्टफ्लो डिजिटल प्रेस'),
            COALESCE(NULLIF(v_name_en, ''), 'PrintFlow Digital Press'),
            'default-company',
            COALESCE(v_address, 'काठमाडौं, नेपाल'),
            COALESCE(v_dispatch_from, 'मुख्य शाखा, काठमाडौं'),
            COALESCE(v_pan, '६००००००००'),
            COALESCE(v_vat, '६००००००००'),
            COALESCE(v_phone, '०१-४४०००००, ९८००००००००'),
            COALESCE(v_email, 'info@printflow.com'),
            COALESCE(v_website, 'www.printflow.com'),
            COALESCE(v_sig, 'अधिकारिक प्रतिनिधि'),
            COALESCE(v_prefix, 'DB-२०८१-'),
            COALESCE(v_suffix, ''),
            COALESCE(v_pad, 3),
            COALESCE(v_terms, 'यो कागजात प्रिन्टफ्लो कम्प्युटर प्रणालीबाट उत्पन्न गरिएको आधिकारीक डिस्प्याच चलानी बिल हो।'),
            true,
            true
          ) RETURNING "id" INTO new_company_id;

          -- Initialize chalani sequence from existing dispatch_order_number_seq if any dispatches exist
          IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'dispatch_order_number_seq') THEN
            SELECT last_value, is_called INTO v_seq_val, v_is_called FROM "dispatch_order_number_seq";
            INSERT INTO "company_chalani_sequences" ("company_id", "last_number")
            VALUES (new_company_id, CASE WHEN v_is_called THEN v_seq_val ELSE 0 END)
            ON CONFLICT ("company_id") DO NOTHING;
          ELSE
            INSERT INTO "company_chalani_sequences" ("company_id", "last_number")
            VALUES (new_company_id, 0)
            ON CONFLICT ("company_id") DO NOTHING;
          END IF;

          -- Copy any custom keys from company_info into company_metadata
          INSERT INTO "company_metadata" ("company_id", "key", "value")
          SELECT new_company_id, "key", "value"
          FROM "company_info"
          WHERE "key" NOT IN (
            'company_name', 'company_name_en', 'address', 'dispatch_from',
            'pan', 'vat', 'phone', 'email', 'website', 'authorized_signatory_name',
            'dispatch_prefix', 'dispatch_suffix', 'dispatch_sn_pad', 'dispatch_terms'
          )
          ON CONFLICT ("company_id", "key") DO NOTHING;
        END IF;
      END $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_dispatch_orders_legacy_number";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_dispatch_orders_company_number";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_dispatch_orders_company_id";`);
    await queryRunner.query(`ALTER TABLE "dispatch_orders" DROP CONSTRAINT IF EXISTS "fk_dispatch_orders_company";`);
    await queryRunner.query(`ALTER TABLE "dispatch_orders" DROP COLUMN IF EXISTS "chalani_seq", DROP COLUMN IF EXISTS "company_id";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_job_orders_company_id";`);
    await queryRunner.query(`ALTER TABLE "job_orders" DROP CONSTRAINT IF EXISTS "fk_job_orders_company";`);
    await queryRunner.query(`ALTER TABLE "job_orders" DROP COLUMN IF EXISTS "company_id", DROP COLUMN IF EXISTS "assigned_to_name";`);
    await queryRunner.query(`ALTER TABLE "production_machines" DROP COLUMN IF EXISTS "owner_id", DROP COLUMN IF EXISTS "owner_name";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "company_chalani_sequences";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "company_metadata";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "companies";`);
  }
}
