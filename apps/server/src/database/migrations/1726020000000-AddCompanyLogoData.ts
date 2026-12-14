import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCompanyLogoData1726020000000 implements MigrationInterface {
  name = 'AddCompanyLogoData1726020000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "companies"
      ADD COLUMN IF NOT EXISTS "logo_data" TEXT;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "companies"
      DROP COLUMN IF EXISTS "logo_data";
    `);
  }
}
