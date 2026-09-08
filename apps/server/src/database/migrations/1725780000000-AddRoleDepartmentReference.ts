import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRoleDepartmentReference1725780000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "department_id" UUID REFERENCES "departments"("id") ON DELETE SET NULL');
    await queryRunner.query('CREATE INDEX IF NOT EXISTS "IDX_roles_department_id" ON "roles" ("department_id")');
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_roles_department_id"');
    await queryRunner.query('ALTER TABLE "roles" DROP COLUMN IF EXISTS "department_id"');
  }
}
