import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRolesAndModulePermissions1725730000000 implements MigrationInterface {
  name = 'CreateRolesAndModulePermissions1725730000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Create roles table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "roles" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "code" VARCHAR(50) UNIQUE NOT NULL,
        "name_nepali" VARCHAR(100) NOT NULL,
        "name_english" VARCHAR(100) NOT NULL,
        "department" VARCHAR(100) NOT NULL DEFAULT 'सामान्य',
        "description" VARCHAR(255),
        "sort_order" INT NOT NULL DEFAULT 0,
        "is_active" BOOLEAN NOT NULL DEFAULT true
      );
    `);

    // 2. Create module_permission table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "module_permission" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        "role_id" UUID NOT NULL REFERENCES "roles"("id") ON DELETE CASCADE,
        "module_key" VARCHAR(50) NOT NULL,
        "permission_key" VARCHAR(100) NOT NULL,
        "is_granted" BOOLEAN NOT NULL DEFAULT false,
        CONSTRAINT "uq_role_permission" UNIQUE ("role_id", "permission_key")
      );
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_module_permission_role" ON "module_permission" ("role_id");
      CREATE INDEX IF NOT EXISTS "idx_module_permission_module" ON "module_permission" ("module_key");
    `);

    // 3. Add role_id to accounts
    await queryRunner.query(`
      ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "role_id" UUID REFERENCES "roles"("id") ON DELETE SET NULL;
    `);

    // 4. Add role_id to employees
    await queryRunner.query(`
      ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "role_id" UUID REFERENCES "roles"("id") ON DELETE SET NULL;
    `);

    // 5. Seed default roles
    const roles = [
      {
        code: 'admin',
        nameNepali: 'प्रशासक (Admin)',
        nameEnglish: 'Administrator',
        department: 'सम्पूर्ण प्रणाली नियन्त्रण',
        description: 'सम्पूर्ण मोड्युल, वित्तीय अधिकार र प्रणाली कन्फिगरेसनमा पूर्ण नियन्त्रण',
        sortOrder: 10,
      },
      {
        code: 'design',
        nameNepali: 'डिजाइनर (Design)',
        nameEnglish: 'Designer',
        department: 'डिजाइन तथा सीटीपी शाखा',
        description: 'ग्राफिक डिजाइन, कलर सेपरेसन र प्लेट मेकिङ व्यवस्थापन',
        sortOrder: 20,
      },
      {
        code: 'print',
        nameNepali: 'मेसिन अपरेटर (Print)',
        nameEnglish: 'Press Operator',
        department: 'अफसेट छपाई प्रेस',
        description: 'अफसेट तथा डिजिटल मेसिन सञ्चालन र कागज मौज्दात उपयोग',
        sortOrder: 30,
      },
      {
        code: 'post_print',
        nameNepali: 'फिनिसर / बाइन्डर (Post-Print)',
        nameEnglish: 'Finisher & Binder',
        department: 'बाइन्डिङ तथा कटर',
        description: 'कागज कटिङ, लेमिनेसन, नम्बरिङ, फोल्डिङ तथा पुस्तक बाइन्डिङ',
        sortOrder: 40,
      },
      {
        code: 'delivery',
        nameNepali: 'डेलिभरी अधिकृत (Delivery)',
        nameEnglish: 'Delivery Officer',
        department: 'वितरण तथा डिस्प्याच',
        description: 'तयार सामग्री गुणस्तर जाँच, ग्राहक सम्पर्क र डेलिभरी व्यवस्थापन',
        sortOrder: 50,
      },
      {
        code: 'accounting',
        nameNepali: 'लेखापाल (Accountant)',
        nameEnglish: 'Accountant',
        department: 'बिलिङ तथा वित्तीय शाखा',
        description: 'बिलिङ, भ्याट, भुक्तानी संकलन र दोहोरो लेखा खाता व्यवस्थापन',
        sortOrder: 60,
      },
      {
        code: 'user',
        nameNepali: 'साधारण कर्मचारी (User)',
        nameEnglish: 'Staff User',
        department: 'सामान्य कर्मचारी',
        description: 'साधारण कार्य अवलोकन तथा सीमित पहुँच',
        sortOrder: 70,
      },
    ];

    for (const r of roles) {
      await queryRunner.query(`
        INSERT INTO "roles" ("code", "name_nepali", "name_english", "department", "description", "sort_order", "is_active")
        VALUES ($1, $2, $3, $4, $5, $6, true)
        ON CONFLICT ("code") DO UPDATE
        SET "name_nepali" = EXCLUDED."name_nepali",
            "name_english" = EXCLUDED."name_english",
            "department" = EXCLUDED."department",
            "description" = EXCLUDED."description",
            "sort_order" = EXCLUDED."sort_order";
      `, [r.code, r.nameNepali, r.nameEnglish, r.department, r.description, r.sortOrder]);
    }

    // 6. Backfill employees.role_id based on role string
    await queryRunner.query(`
      UPDATE "employees" e
      SET "role_id" = r."id"
      FROM "roles" r
      WHERE e."role" = r."code" AND e."role_id" IS NULL;
    `);

    // 7. Seed module_permission table
    const rolesRes = await queryRunner.query(`SELECT "id", "code" FROM "roles"`);
    const roleIdMap: Record<string, string> = {};
    for (const row of rolesRes) {
      roleIdMap[row.code] = row.id;
    }

    const allModulePermissions = [
      { module: 'dashboard', key: 'dashboard.view' },
      { module: 'production_map', key: 'production.map' },
      { module: 'production_map', key: 'orders.advance_stage' },
      { module: 'orders', key: 'orders.view' },
      { module: 'orders', key: 'orders.create' },
      { module: 'orders', key: 'orders.due' },
      { module: 'orders', key: 'orders.completed' },
      { module: 'orders', key: 'orders.advance_stage' },
      { module: 'customers', key: 'customers.manage' },
      { module: 'inventory', key: 'inventory.view' },
      { module: 'inventory', key: 'inventory.manage' },
      { module: 'accounting', key: 'accounting.manage' },
      { module: 'setup', key: 'setup.manage' },
      { module: 'setup', key: 'permissions.manage' },
    ];

    const defaultRolePerms: Record<string, string[]> = {
      admin: ['*'],
      design: ['dashboard.view', 'production.map', 'orders.view', 'orders.advance_stage', 'inventory.view'],
      print: ['dashboard.view', 'production.map', 'orders.view', 'orders.advance_stage', 'inventory.view', 'inventory.manage'],
      post_print: ['dashboard.view', 'production.map', 'orders.view', 'orders.advance_stage'],
      delivery: ['dashboard.view', 'production.map', 'orders.view', 'orders.due', 'orders.completed', 'orders.advance_stage', 'customers.manage'],
      accounting: ['dashboard.view', 'orders.view', 'orders.completed', 'accounting.manage', 'customers.manage'],
      user: ['dashboard.view', 'orders.view'],
    };

    for (const [roleCode, grantedList] of Object.entries(defaultRolePerms)) {
      const roleId = roleIdMap[roleCode];
      if (!roleId) continue;
      const isAdmin = roleCode === 'admin';

      for (const item of allModulePermissions) {
        const isGranted = isAdmin || grantedList.includes(item.key);
        await queryRunner.query(`
          INSERT INTO "module_permission" ("role_id", "module_key", "permission_key", "is_granted")
          VALUES ($1, $2, $3, $4)
          ON CONFLICT ("role_id", "permission_key") DO UPDATE
          SET "is_granted" = EXCLUDED."is_granted";
        `, [roleId, item.module, item.key, isGranted]);
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "employees" DROP COLUMN IF EXISTS "role_id";`);
    await queryRunner.query(`ALTER TABLE "accounts" DROP COLUMN IF EXISTS "role_id";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "module_permission" CASCADE;`);
    await queryRunner.query(`DROP TABLE IF EXISTS "roles" CASCADE;`);
  }
}
