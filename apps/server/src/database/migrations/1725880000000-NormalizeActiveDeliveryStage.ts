import { MigrationInterface, QueryRunner } from 'typeorm';

export class NormalizeActiveDeliveryStage1725880000000 implements MigrationInterface {
  name = 'NormalizeActiveDeliveryStage1725880000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "job_orders" job
      SET "stage" = department."name_nepali"
      FROM "departments" department
      WHERE job."current_department_code" = department."code"
        AND department."code" = 'delivery'
        AND job."status" <> 'completed'
    `);
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // The old value incorrectly marked active delivery work as completed and is not restored.
  }
}
