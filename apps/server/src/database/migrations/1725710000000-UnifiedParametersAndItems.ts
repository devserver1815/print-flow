import { MigrationInterface, QueryRunner } from 'typeorm';

export class UnifiedParametersAndItems1725710000000 implements MigrationInterface {
  name = 'UnifiedParametersAndItems1725710000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Create unified setup_parameters table for machines, measurement units, finishing etc.
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "setup_parameters" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "group" VARCHAR(50) NOT NULL,
        "unique_identifier" VARCHAR(100) NOT NULL,
        "title" VARCHAR(255) NOT NULL,
        "slug" VARCHAR(100) NOT NULL,
        "orderby" INT NOT NULL DEFAULT 0,
        "is_active" BOOLEAN NOT NULL DEFAULT true,
        "detail" JSONB DEFAULT '{}'
      );
      CREATE UNIQUE INDEX IF NOT EXISTS "idx_setup_param_group_unique" ON "setup_parameters"("group", "unique_identifier");
      CREATE INDEX IF NOT EXISTS "idx_setup_param_group_slug" ON "setup_parameters"("group", "slug");
    `);

    // 2. Migrate existing measurement units into setup_parameters
    await queryRunner.query(`
      INSERT INTO "setup_parameters" ("group", "unique_identifier", "title", "slug", "orderby", "is_active", "detail")
      SELECT 
        'measurement_unit', 
        'unit_' || REPLACE(LOWER("abbreviation"), ' ', '_'), 
        "name_nepali", 
        "abbreviation", 
        "sort_order", 
        "is_active", 
        '{}'::jsonb
      FROM "measurement_units"
      ON CONFLICT ("group", "unique_identifier") DO NOTHING;
    `);

    // 3. Migrate existing production machines into setup_parameters
    await queryRunner.query(`
      INSERT INTO "setup_parameters" ("group", "unique_identifier", "title", "slug", "orderby", "is_active", "detail")
      SELECT 
        'machine', 
        'mach_' || SUBSTRING("id"::text, 1, 8), 
        "name_nepali", 
        LOWER(REGEXP_REPLACE("name_nepali", '[^a-zA-Z0-9]+', '-', 'g')), 
        10, 
        "is_active", 
        jsonb_build_object('model', "model")
      FROM "production_machines"
      ON CONFLICT ("group", "unique_identifier") DO NOTHING;
    `);

    // 4. Seed press finishing operations
    await queryRunner.query(`
      INSERT INTO "setup_parameters" ("group", "unique_identifier", "title", "slug", "orderby", "is_active", "detail") VALUES
      ('finishing', 'fin_lam_gloss', 'ग्लस ल्यामिनेसन (Gloss Lamination)', 'gloss-lamination', 10, true, '{"type":"lamination"}'::jsonb),
      ('finishing', 'fin_lam_matt', 'म्याट ल्यामिनेसन (Matt Lamination)', 'matt-lamination', 20, true, '{"type":"lamination"}'::jsonb),
      ('finishing', 'fin_creasing', 'क्रिजिङ तथा फोल्डिङ (Creasing & Folding)', 'creasing-folding', 30, true, '{"type":"folding"}'::jsonb),
      ('finishing', 'fin_binding_perfect', 'पर्फेक्ट गम बाइन्डिङ (Book Binding)', 'perfect-binding', 40, true, '{"type":"binding"}'::jsonb),
      ('finishing', 'fin_binding_spiral', 'स्पाइरल / वायर बाइन्डिङ (Spiral Binding)', 'spiral-binding', 50, true, '{"type":"binding"}'::jsonb),
      ('finishing', 'fin_die_cutting', 'डाई कटिङ (Die Cutting / Punching)', 'die-cutting', 60, true, '{"type":"cutting"}'::jsonb),
      ('finishing', 'fin_uv_varnish', 'स्पट युभी वार्निस (Spot UV Varnish)', 'spot-uv', 70, true, '{"type":"coating"}'::jsonb)
      ON CONFLICT ("group", "unique_identifier") DO NOTHING;
    `);

    // 5. Create items table with SKU and ACC_CODE
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "items" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "sku" VARCHAR(100) NOT NULL UNIQUE,
        "acc_code" VARCHAR(100) NOT NULL,
        "title" VARCHAR(255) NOT NULL,
        "detail" TEXT,
        "category" VARCHAR(80),
        "unit_price" NUMERIC(12, 2) NOT NULL DEFAULT 0,
        "is_active" BOOLEAN NOT NULL DEFAULT true
      );
      CREATE INDEX IF NOT EXISTS "idx_items_sku" ON "items"("sku");
      CREATE INDEX IF NOT EXISTS "idx_items_acc_code" ON "items"("acc_code");
      CREATE INDEX IF NOT EXISTS "idx_items_title" ON "items"("title");
    `);

    // 6. Seed initial items with SKU and ACCOUNT_CODE
    await queryRunner.query(`
      INSERT INTO "items" ("sku", "acc_code", "title", "detail", "category", "unit_price", "is_active") VALUES
      ('SKU-PAP-A4-75GSM', '5010-RAW-PAPER', 'जेके कोपियर ए४ ७५ जीएसएम (JK Copier A4)', 'डिजिटल प्रिन्ट तथा फोटोकपी पेपर, ५०० पाना प्रति रिम', 'paper', 580.00, true),
      ('SKU-PAP-ART-170GSM', '5010-RAW-PAPER', '१७० जीएसएम आर्ट पेपर (Art Paper 170 GSM)', 'क्यालेन्डर, ब्रोसर तथा कभर पेजका लागि प्रिमियम ग्लस पेपर', 'paper', 2400.00, true),
      ('SKU-INK-OFFSET-CYAN', '5020-RAW-INK', 'अफसेट प्रोसेस सियान मसी (Process Cyan Ink)', 'चार रंगी अफसेट मेसिनका लागि १ केजी डब्बा', 'ink', 1250.00, true),
      ('SKU-STP-FLASH-40MM', '5030-RAW-STAMP', 'सेल्फ-इङ्किङ छाप बडी ४० मिमी (Flash Stamp Body 40mm)', 'कार्यालय प्रयोजनका लागि गोल छाप कभर', 'stamp', 350.00, true),
      ('SKU-SRV-OFFSET-IMP', '4010-PRINT-REV', 'अफसेट छपाई सेवा प्रति हजार (Offset Impression)', 'प्रति हजार इम्प्रेसन मेसिन छपाई शुल्क', 'service', 250.00, true)
      ON CONFLICT ("sku") DO NOTHING;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "items";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "setup_parameters";`);
  }
}
