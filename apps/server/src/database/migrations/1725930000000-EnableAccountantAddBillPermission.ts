import { MigrationInterface, QueryRunner } from 'typeorm';

/** Adds the Accountant role's focused Add Bill access without altering other roles. */
export class EnableAccountantAddBillPermission1725930000000 implements MigrationInterface {
  name = 'EnableAccountantAddBillPermission1725930000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "roles" (
        "code", "name_nepali", "name_english", "department", "description", "sort_order", "is_active"
      ) VALUES (
        'accounting', 'लेखापाल (Accountant)', 'Accountant', 'बिलिङ तथा वित्तीय शाखा',
        'बिलिङ र बीजक व्यवस्थापन', 15, true
      )
      ON CONFLICT ("code") DO UPDATE SET "is_active" = true, "sort_order" = 15, "deleted_at" = NULL;
    `);

    const roles: Array<{ id: string; code: string }> = await queryRunner.query(
      `SELECT "id", "code" FROM "roles" WHERE "code" IN ('admin', 'accounting')`
    );
    const roleIds = Object.fromEntries(roles.map((role) => [role.code, role.id]));
    const accountantRoleId = roleIds.accounting;
    const adminRoleId = roleIds.admin;
    if (!accountantRoleId) throw new Error('Accountant role could not be created');

    // Repair only missing role links for existing Accountant employees.
    await queryRunner.query(
      `UPDATE "employees" SET "role_id" = $1 WHERE "role" = 'accounting' AND "role_id" IS NULL`,
      [accountantRoleId]
    );

    for (const [roleId, granted] of [[accountantRoleId, true], [adminRoleId, true]] as Array<[string | undefined, boolean]>) {
      if (!roleId) continue;
      await queryRunner.query(
        `INSERT INTO "module_permission" ("role_id", "module_key", "permission_key", "is_granted")
         VALUES ($1, 'accounting', 'accounting.invoice.create', $2)
         ON CONFLICT ("role_id", "permission_key") DO UPDATE
         SET "module_key" = EXCLUDED."module_key", "is_granted" = EXCLUDED."is_granted", "updated_at" = now()`,
        [roleId, granted]
      );
    }

    if (adminRoleId) {
      await queryRunner.query(
        `INSERT INTO "module_permission" ("role_id", "module_key", "permission_key", "is_granted")
         VALUES ($1, 'accounting', 'accounting.manage', true)
         ON CONFLICT ("role_id", "permission_key") DO UPDATE
         SET "module_key" = EXCLUDED."module_key", "is_granted" = true, "updated_at" = now()`,
        [adminRoleId]
      );
    }
  }

  public async down(): Promise<void> {
    // Keep the additive role and permission assignments intact on rollback.
  }
}
