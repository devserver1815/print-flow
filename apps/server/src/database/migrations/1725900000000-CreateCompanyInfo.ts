import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCompanyInfo1725900000000 implements MigrationInterface {
  name = 'CreateCompanyInfo1725900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Create company_info table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "company_info" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "key" VARCHAR(100) NOT NULL UNIQUE,
        "value" TEXT,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
      );
    `);

    // 2. Index on key for high-speed lookups
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "idx_company_info_key" ON "company_info"("key");`);

    // 3. Insert baseline initial configuration
    const initialValues: [string, string][] = [
      ['company_name', 'प्रिन्टफ्लो डिजिटल प्रेस'],
      ['company_name_en', 'PrintFlow Digital Press'],
      ['address', 'काठमाडौं, नेपाल'],
      ['dispatch_from', 'मुख्य शाखा, काठमाडौं'],
      ['pan', '६००००००००'],
      ['vat', '६००००००००'],
      ['phone', '०१-४४०००००, ९८००००००००'],
      ['email', 'info@printflow.com'],
      ['website', 'www.printflow.com'],
      ['dispatch_prefix', 'DB-२०८१-'],
      ['dispatch_suffix', ''],
      ['dispatch_sn_pad', '3'],
      ['dispatch_terms', 'यो कागजात प्रिन्टफ्लो कम्प्युटर प्रणालीबाट उत्पन्न गरिएको आधिकारीक डिस्प्याच चलानी बिल हो।'],
      ['authorized_signatory_name', 'अधिकारिक प्रतिनिधि'],
    ];

    for (const [key, value] of initialValues) {
      await queryRunner.query(
        `INSERT INTO "company_info" ("key", "value") VALUES ($1, $2) ON CONFLICT ("key") DO NOTHING;`,
        [key, value]
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "company_info";`);
  }
}
