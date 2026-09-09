import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Converts PostgreSQL Gregorian DATE columns (delivery_date in job_orders,
 * joining_date in employees) to VARCHAR(50) so they can natively store
 * Nepali (Bikram Sambat - BS) dates without range/calendar errors.
 */
export class ConvertDateColumnsToVarchar1725820000000 implements MigrationInterface {
  name = 'ConvertDateColumnsToVarchar1725820000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "job_orders" 
      ALTER COLUMN "delivery_date" TYPE VARCHAR(50) 
      USING "delivery_date"::VARCHAR;
    `);

    await queryRunner.query(`
      ALTER TABLE "employees" 
      ALTER COLUMN "joining_date" TYPE VARCHAR(50) 
      USING "joining_date"::VARCHAR;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Reverting to date is optional and may fail on non-Gregorian values
  }
}
