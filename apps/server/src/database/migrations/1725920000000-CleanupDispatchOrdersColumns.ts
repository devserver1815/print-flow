import { MigrationInterface, QueryRunner } from 'typeorm';

export class CleanupDispatchOrdersColumns1725920000000 implements MigrationInterface {
  name = 'CleanupDispatchOrdersColumns1725920000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Preserve company link on existing rows where from_name matches a registered company
    await queryRunner.query(`
      UPDATE "dispatch_orders" d
      SET "company_id" = c."id"
      FROM "companies" c
      WHERE d."company_id" IS NULL
        AND d."from_name" IS NOT NULL
        AND TRIM(d."from_name") = TRIM(c."name")
        AND c."deleted_at" IS NULL;
    `);

    // Remove confirmed unnecessary columns while preserving all existing records and relationships
    await queryRunner.query(`
      ALTER TABLE "dispatch_orders"
        DROP COLUMN IF EXISTS "approx_distance",
        DROP COLUMN IF EXISTS "transaction_type",
        DROP COLUMN IF EXISTS "document_details",
        DROP COLUMN IF EXISTS "transport_id_name",
        DROP COLUMN IF EXISTS "transport_doc_no",
        DROP COLUMN IF EXISTS "from_name",
        DROP COLUMN IF EXISTS "from_pan",
        DROP COLUMN IF EXISTS "from_address",
        DROP COLUMN IF EXISTS "from_dispatch_from",
        DROP COLUMN IF EXISTS "to_name",
        DROP COLUMN IF EXISTS "to_pan",
        DROP COLUMN IF EXISTS "to_address",
        DROP COLUMN IF EXISTS "to_ship_to";
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "dispatch_orders"
        ADD COLUMN IF NOT EXISTS "approx_distance" VARCHAR(64),
        ADD COLUMN IF NOT EXISTS "transaction_type" VARCHAR(64) DEFAULT 'सामान आपूर्ति (Supply)',
        ADD COLUMN IF NOT EXISTS "document_details" VARCHAR(120),
        ADD COLUMN IF NOT EXISTS "transport_id_name" VARCHAR(160),
        ADD COLUMN IF NOT EXISTS "transport_doc_no" VARCHAR(64),
        ADD COLUMN IF NOT EXISTS "from_name" VARCHAR(160) DEFAULT 'प्रिन्टफ्लो डिजिटल प्रेस',
        ADD COLUMN IF NOT EXISTS "from_pan" VARCHAR(64) DEFAULT '६००००००००',
        ADD COLUMN IF NOT EXISTS "from_address" TEXT DEFAULT 'काठमाडौं, नेपाल',
        ADD COLUMN IF NOT EXISTS "from_dispatch_from" VARCHAR(160) DEFAULT 'मुख्य शाखा',
        ADD COLUMN IF NOT EXISTS "to_name" VARCHAR(160) NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS "to_pan" VARCHAR(64),
        ADD COLUMN IF NOT EXISTS "to_address" TEXT,
        ADD COLUMN IF NOT EXISTS "to_ship_to" TEXT;
    `);
  }
}
