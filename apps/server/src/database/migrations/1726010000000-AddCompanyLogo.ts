import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCompanyLogo1726010000000 implements MigrationInterface {
  name = 'AddCompanyLogo1726010000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "companies"
      ADD COLUMN IF NOT EXISTS "logo" TEXT;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "companies"
      DROP COLUMN IF EXISTS "logo";
    `);
  }
}
