import { MigrationInterface, QueryRunner } from 'typeorm';

/** Repairs the existing Accountant role and grants only the requested Add Bill permission. */
export class RestoreActiveAccountantRole1725940000000 implements MigrationInterface {
  name = 'RestoreActiveAccountantRole1725940000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "roles" (
        "code", "name_nepali", "name_english", "department", "description", "sort_order", "is_active"
      ) VALUES (
        'accounting', 'लेखापाल (Accountant)', 'Accountant', 'बिलिङ तथा वित्तीय शाखा',
        'बिलिङ र बीजक व्यवस्थापन', 15, true
      )
      ON CONFLICT ("code") DO UPDATE SET
        "is_active" = true,
        "sort_order" = 15,
        "deleted_at" = NULL;
    `);

    const [accountant] = await queryRunner.query(
      `SELECT "id" FROM "roles" WHERE "code" = 'accounting' AND "deleted_at" IS NULL`
    );
    if (!accountant?.id) throw new Error('Accountant role could not be restored');

    // Link only legacy Accountant employees whose role relation is missing.
    await queryRunner.query(
      `UPDATE "employees" SET "role_id" = $1 WHERE "role" = 'accounting' AND "role_id" IS NULL`,
      [accountant.id]
    );

    // Add/enable the one requested grant; do not rewrite any other permissions.
    for (const roleCode of ['admin', 'accounting']) {
      const [role] = roleCode === 'accounting'
        ? [accountant]
        : await queryRunner.query(`SELECT "id" FROM "roles" WHERE "code" = 'admin' AND "deleted_at" IS NULL`);
      if (!role?.id) continue;
      await queryRunner.query(
        `INSERT INTO "module_permission" ("role_id", "module_key", "permission_key", "is_granted")
         VALUES ($1, 'accounting', 'accounting.invoice.create', true)
         ON CONFLICT ("role_id", "permission_key") DO UPDATE
         SET "module_key" = EXCLUDED."module_key", "is_granted" = true, "updated_at" = now()`,
        [role.id]
      );
    }
  }

  public async down(): Promise<void> {
    // Deliberately retain role and permission data so rollback cannot disrupt assigned users.
  }
}
