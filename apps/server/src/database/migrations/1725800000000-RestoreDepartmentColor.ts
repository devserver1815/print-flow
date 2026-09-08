import { MigrationInterface, QueryRunner } from 'typeorm';

export class RestoreDepartmentColor1725800000000 implements MigrationInterface {
  name = 'RestoreDepartmentColor1725800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "departments" ADD COLUMN IF NOT EXISTS "color" varchar(7) NOT NULL DEFAULT '#0d9488'`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "departments" DROP COLUMN IF EXISTS "color"');
  }
}
