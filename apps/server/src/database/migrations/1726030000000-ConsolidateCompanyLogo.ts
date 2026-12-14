import { MigrationInterface, QueryRunner } from 'typeorm';

export class ConsolidateCompanyLogo1726030000000 implements MigrationInterface {
  name = 'ConsolidateCompanyLogo1726030000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "companies"
      SET "logo" = "logo_data"
      WHERE "logo_data" IS NOT NULL;
    `);
    await queryRunner.query(`
      ALTER TABLE "companies"
      DROP COLUMN IF EXISTS "logo_data";
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "companies"
      ADD COLUMN IF NOT EXISTS "logo_data" TEXT;
    `);
  }
}
