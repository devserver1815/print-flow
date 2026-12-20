import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmployeeUsernameColumn1726050000000 implements MigrationInterface {
  name = 'AddEmployeeUsernameColumn1726050000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "employees"
      ADD COLUMN IF NOT EXISTS "username" character varying(100)
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'UQ_employees_username'
            AND conrelid = 'employees'::regclass
        ) AND NOT EXISTS (
          SELECT 1
          FROM pg_indexes
          WHERE tablename = 'employees'
            AND indexdef LIKE '%UNIQUE%'
            AND indexdef LIKE '%(username)%'
        ) THEN
          ALTER TABLE "employees"
          ADD CONSTRAINT "UQ_employees_username" UNIQUE ("username");
        END IF;
      END $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "employees"
      DROP CONSTRAINT IF EXISTS "UQ_employees_username"
    `);
    await queryRunner.query(`
      ALTER TABLE "employees"
      DROP COLUMN IF EXISTS "username"
    `);
  }
}
