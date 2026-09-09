import { MigrationInterface, QueryRunner } from 'typeorm';

/** Paper stock inventory is no longer part of the product master data. */
export class DropPaperStockInventory1725810000000 implements MigrationInterface {
  name = 'DropPaperStockInventory1725810000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "paper_stocks" CASCADE');
  }

  public async down(): Promise<void> {
    // Deliberately irreversible: removed inventory data must be restored from backup.
  }
}
