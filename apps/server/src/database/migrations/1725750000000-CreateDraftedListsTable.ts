import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class CreateDraftedListsTable1725750000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const tableExists = await queryRunner.hasTable('drafted_lists');
    if (!tableExists) {
      await queryRunner.createTable(
        new Table({
          name: 'drafted_lists',
          columns: [
            {
              name: 'id',
              type: 'uuid',
              isPrimary: true,
              generationStrategy: 'uuid',
              default: 'gen_random_uuid()',
            },
            {
              name: 'type',
              type: 'varchar',
              length: '50',
              isNullable: false,
            },
            {
              name: 'title',
              type: 'varchar',
              length: '255',
              isNullable: false,
            },
            {
              name: 'order_number',
              type: 'varchar',
              length: '50',
              isNullable: true,
            },
            {
              name: 'detail',
              type: 'jsonb',
              isNullable: true,
            },
            {
              name: 'is_converted',
              type: 'boolean',
              default: false,
            },
            {
              name: 'created_at',
              type: 'timestamp with time zone',
              default: 'CURRENT_TIMESTAMP',
            },
            {
              name: 'updated_at',
              type: 'timestamp with time zone',
              default: 'CURRENT_TIMESTAMP',
            },
          ],
        }),
        true
      );

      await queryRunner.createIndex(
        'drafted_lists',
        new TableIndex({
          name: 'IDX_drafted_lists_type',
          columnNames: ['type'],
        })
      );

      await queryRunner.createIndex(
        'drafted_lists',
        new TableIndex({
          name: 'IDX_drafted_lists_title',
          columnNames: ['title'],
        })
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const tableExists = await queryRunner.hasTable('drafted_lists');
    if (tableExists) {
      await queryRunner.dropTable('drafted_lists');
    }
  }
}
