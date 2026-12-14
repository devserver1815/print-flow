import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { env } from '../../config/env.config';
import { AppDataSource, isDatabaseConnected } from '../../database/data-source';
import { DepartmentEntity } from './department.entity';
import { WorkflowTemplateEntity, WorkflowTemplateStepEntity } from './workflow-template.entity';
import { OrderTypeEntity } from './order-type.entity';
import { CustomerEntity } from './customer.entity';
import { ProductionMachineEntity } from './machine.entity';
import { MeasurementUnitEntity } from './measurement-unit.entity';
import { SetupParameterEntity } from './setup-parameter.entity';
import { ItemEntity } from './item.entity';
import {
  CompanyEntity,
  CompanyMetadataEntity,
  CompanyChalaniSequenceEntity,
} from './company.entity';
import { EmployeeEntity } from '../payroll/employee.entity';
import { ILike } from 'typeorm';

import { RoleEntity } from './role.entity';
import { ModulePermissionEntity } from './module-permission.entity';
import { APP_MODULES } from '../../config/app_modules';
import { AuthService } from '../auth/auth.service';

const normalizeDepartmentColor = (color?: string) =>
  /^#[0-9a-fA-F]{6}$/.test(color || '') ? color! : '#0d9488';
type EmployeeWriteData = Partial<EmployeeEntity> & { password?: string };

export class SettingsService {
  // Empty compatibility collection; production paths require PostgreSQL.
  private inMemoryDepartments: DepartmentEntity[] = [];
  /* Removed fixture-only in-memory employees, roles, departments, and permissions.
  private inMemoryRoles: RoleEntity[] = DEFAULT_ROLES.map((role, index) => Object.assign(new RoleEntity(), {
    id: `role-${role.code}`, code: role.code, nameNepali: role.nameNepali, nameEnglish: role.nameEnglish,
    department: role.department, description: role.description, sortOrder: role.sortOrder || index, isActive: true,
  }));
  // In-memory fallback cache for role permissions
  private inMemoryRolePermissions: Record<string, string[]> = {
    ...DEFAULT_ROLE_PERMISSIONS,
  };

  private inMemoryEmployees: any[] = [
    {
      id: '4cc0f9f6-66f2-40f1-92ac-5ebe5f34789b',
      employeeCode: 'EMP-१०१',
      username: 'admin',
      nameNepali: 'प्रशासक (System Admin)',
      nameEnglish: 'System Administrator',
      email: 'admin@printflow.local',
      phone: '९८००००००००',
      role: 'admin',
      designationNepali: 'प्रमुख कार्यकारी / व्यवस्थापक',
      isActive: true,
      joiningDate: '2024-01-01',
    },
    {
      id: '5dd1f9f6-66f2-40f1-92ac-5ebe5f34789c',
      employeeCode: 'EMP-१०२',
      username: 'deepak',
      nameNepali: 'दीपक महर्जन',
      nameEnglish: 'Deepak Maharjan',
      email: 'deepak@printflow.local',
      phone: '९८५१००००००',
      role: 'design',
      designationNepali: 'वरिष्ठ ग्राफिक डिजाइनर तथा सीटीपी इन्चार्ज',
      isActive: true,
      joiningDate: '2024-01-15',
    },
    {
      id: '6ee2f9f6-66f2-40f1-92ac-5ebe5f34789d',
      employeeCode: 'EMP-१०३',
      username: 'ramesh',
      nameNepali: 'रमेश तामाङ',
      nameEnglish: 'Ramesh Tamang',
      email: 'ramesh@printflow.local',
      phone: '९८४१२३४५६७',
      role: 'print',
      designationNepali: 'हेड प्रिन्टिङ मेसिन अपरेटर (कलर म्याचिङ)',
      isActive: true,
      joiningDate: '2024-02-01',
    },
    {
      id: '7ff3f9f6-66f2-40f1-92ac-5ebe5f34789e',
      employeeCode: 'EMP-१०४',
      username: 'sita',
      nameNepali: 'सीता कार्की',
      nameEnglish: 'Sita Karki',
      email: 'sita@printflow.local',
      phone: '९८६०००००००',
      role: 'post_print',
      designationNepali: 'बाइन्डिङ, फोल्डिङ तथा लेमिनेसन इन्चार्ज',
      isActive: true,
      joiningDate: '2024-02-10',
    },
    {
      id: '8aa4f9f6-66f2-40f1-92ac-5ebe5f34789f',
      employeeCode: 'EMP-१०५',
      username: 'bikash',
      nameNepali: 'विकास श्रेष्ठ',
      nameEnglish: 'Bikash Shrestha',
      email: 'bikash@printflow.local',
      phone: '९८४०११२२३३',
      role: 'delivery',
      designationNepali: 'वितरण तथा डिस्प्याच अधिकृत',
      isActive: true,
      joiningDate: '2024-03-01',
    },
  ];

  */
  // -------------------------------------------------------------
  // Role-Based Permissions Management (Admin Configurable)
  // -------------------------------------------------------------
  async getRolePermissionsMatrix() {
    const permissionsList = APP_MODULES.flatMap((m) =>
      m.permissions.map((p) => ({
        key: p.key,
        label: `${p.nameNepali} (${p.nameEnglish})`,
        category: m.nameNepali,
        action: p.action,
        description: p.description,
      }))
    );

    if (!isDatabaseConnected) throw new Error('Database connection is unavailable');
    try {
        let dbRoles: RoleEntity[] = [];
        const roleRepo = AppDataSource.getRepository(RoleEntity);
        const permRepo = AppDataSource.getRepository(ModulePermissionEntity);

        dbRoles = await roleRepo.find({ order: { sortOrder: 'ASC' } });
        const roleColumnOrder = ['admin', 'accounting', 'design', 'print', 'post_print', 'delivery', 'store', 'user'];
        const roleOrder = new Map(roleColumnOrder.map((code, index) => [code, index]));
        dbRoles.sort((a, b) =>
          (roleOrder.get(a.code) ?? roleColumnOrder.length) - (roleOrder.get(b.code) ?? roleColumnOrder.length) ||
          a.sortOrder - b.sortOrder ||
          a.nameNepali.localeCompare(b.nameNepali)
        );

        /* Fixture-role seeding is intentionally disabled.
        if (dbRoles.length === 0) {
          for (const defRole of DEFAULT_ROLES) {
            await roleRepo.save(
              roleRepo.create({
                code: defRole.code,
                nameNepali: defRole.nameNepali,
                nameEnglish: defRole.nameEnglish,
                department: defRole.department,
                description: defRole.description,
                sortOrder: defRole.sortOrder,
                isActive: true,
              })
            );
          }
          dbRoles = await roleRepo.find({ order: { sortOrder: 'ASC' } });
        } */

        const roles = await Promise.all(
          dbRoles.map(async (r) => {
            if (false) {
              return {
                id: r.id,
                key: r.code,
                label: r.nameNepali,
                dept: r.department || 'प्रशासन',
                permissions: permissionsList.map((p) => p.key),
              };
            }

            // Query module_permission
            const grantedPerms = await permRepo.find({
              where: { roleId: r.id, isGranted: true },
            });

            if (grantedPerms.length > 0) {
              return {
                id: r.id,
                key: r.code,
                label: r.nameNepali,
                dept: r.department || 'शाखा',
                permissions: grantedPerms.map((g) => g.permissionKey),
              };
            }

            // Fallback to setup_parameters
            try {
              const paramRepo = AppDataSource.getRepository(SetupParameterEntity);
              const param = await paramRepo.findOne({
                where: { group: 'role_permissions', slug: r.code },
              });
              if (param?.detail?.permissions && Array.isArray(param.detail.permissions)) {
                return {
                  id: r.id,
                  key: r.code,
                  label: r.nameNepali,
                  dept: r.department || 'शाखा',
                  permissions: param.detail.permissions,
                };
              }
            } catch {}

            // Fallback to default
            const fallback: string[] = [];

            return {
              id: r.id,
              key: r.code,
              label: r.nameNepali,
              dept: r.department || 'शाखा',
              permissions: fallback,
            };
          })
        );

        return {
          modules: APP_MODULES,
          permissionsList,
          roles,
        };
      } catch (err: any) {
        throw new Error(`Could not read roles/module_permission from DB: ${err.message}`);
      }

    /* In-memory fallback removed.
    const roles = DEFAULT_ROLES.map((r) => {
      if (r.code === 'admin') {
        return {
          key: r.code,
          label: r.nameNepali,
          dept: r.department,
          permissions: permissionsList.map((p) => p.key),
        };
      }
      const perms =
        this.inMemoryRolePermissions[r.code] ||
        (DEFAULT_ROLE_PERMISSIONS as Record<string, string[]>)[r.code] ||
        [];
      return {
        key: r.code,
        label: r.nameNepali,
        dept: r.department,
        permissions: perms,
      };
    });

    return {
      modules: APP_MODULES,
      permissionsList,
      roles,
    }; */
  }

  async updateRolePermissions(role: string, permissions: string[]) {
    if (!isDatabaseConnected) throw new Error('Database connection is unavailable');
    if (role === 'admin') {
      throw new Error('प्रशासक (Admin) का सबै अनुमतिहरू अपरिवर्तनीय हुन्छन्।');
    }


    if (isDatabaseConnected) {
      try {
        const roleRepo = AppDataSource.getRepository(RoleEntity);
        const permRepo = AppDataSource.getRepository(ModulePermissionEntity);

        let roleRecord = await roleRepo.findOne({ where: { code: role } });
        /* Fixture role creation is disabled.
        if (!roleRecord) {
          const defRole = DEFAULT_ROLES.find((r) => r.code === role);
          if (defRole) {
            roleRecord = await roleRepo.save(
              roleRepo.create({
                code: defRole.code,
                nameNepali: defRole.nameNepali,
                nameEnglish: defRole.nameEnglish,
                department: defRole.department,
                description: defRole.description,
                sortOrder: defRole.sortOrder,
                isActive: true,
              })
            );
          }
        }

        } */
        if (!roleRecord) throw new Error('Role not found');
        if (roleRecord) {
          // Upsert module permissions for each permission defined in app_modules
          for (const mod of APP_MODULES) {
            for (const perm of mod.permissions) {
              const isGranted = permissions.includes(perm.key);
              let existing = await permRepo.findOne({
                where: { roleId: roleRecord.id, permissionKey: perm.key },
              });

              if (existing) {
                existing.isGranted = isGranted;
                existing.moduleKey = mod.code;
                await permRepo.save(existing);
              } else {
                await permRepo.save(
                  permRepo.create({
                    roleId: roleRecord.id,
                    moduleKey: mod.code,
                    permissionKey: perm.key,
                    isGranted,
                  })
                );
              }
            }
          }
        }

        // Mirror to setup_parameters for backward compatibility
        const paramRepo = AppDataSource.getRepository(SetupParameterEntity);
        let param = await paramRepo.findOne({ where: { group: 'role_permissions', slug: role } });

        if (!param) {
          param = paramRepo.create({
            group: 'role_permissions',
            title: `अनुमति (${role})`,
            slug: role,
            uniqueIdentifier: `role_perm_${role}`,
            orderby: 10,
            isActive: true,
            detail: { permissions },
          });
        } else {
          param.detail = { permissions };
        }

        await paramRepo.save(param);
      } catch (err: any) {
        console.warn('Could not write module_permission to DB:', err.message);
        throw new Error(`भूमिकाको अनुमति सुरक्षित गर्न सकिएन: ${err.message}`);
      }
    }

    return { role, permissions };
  }

  async resetRolePermissions() {
    throw new Error('Default permissions are not available. Configure saved role permissions manually.');
  }

  // -------------------------------------------------------------
  // Unified Setup Parameters (Machines, Measurement Units, Finishing, Page Sizes)
  // -------------------------------------------------------------
  async getParameters(group?: string): Promise<SetupParameterEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(SetupParameterEntity);
      if (group === 'page_size') {
        const count = await repo.count({ where: { group: 'page_size' } });
        if (count === 0) {
          const defaultPageSizes = [
            { title: 'A4', slug: 'a4', uniqueIdentifier: 'ps_a4', orderby: 1, detail: { dimensions: '210 × 297 mm', category: 'standard' } },
            { title: 'A3', slug: 'a3', uniqueIdentifier: 'ps_a3', orderby: 2, detail: { dimensions: '297 × 420 mm', category: 'standard' } },
            { title: 'A5', slug: 'a5', uniqueIdentifier: 'ps_a5', orderby: 3, detail: { dimensions: '148 × 210 mm', category: 'standard' } },
            { title: 'B4', slug: 'b4', uniqueIdentifier: 'ps_b4', orderby: 4, detail: { dimensions: '250 × 353 mm', category: 'standard' } },
            { title: 'B5', slug: 'b5', uniqueIdentifier: 'ps_b5', orderby: 5, detail: { dimensions: '176 × 250 mm', category: 'standard' } },
            { title: 'डिमाइ १/८ (1/8 Demmi)', slug: '1-8-demmi', uniqueIdentifier: 'ps_1_8_demmi', orderby: 6, detail: { dimensions: '5.75 × 8.75 in', category: 'demmi' } },
            { title: 'डिमाइ १/४ (1/4 Demmi)', slug: '1-4-demmi', uniqueIdentifier: 'ps_1_4_demmi', orderby: 7, detail: { dimensions: '8.75 × 11.5 in', category: 'demmi' } },
            { title: 'डिमाइ १/२ (1/2 Demmi)', slug: '1-2-demmi', uniqueIdentifier: 'ps_1_2_demmi', orderby: 8, detail: { dimensions: '11.5 × 17.5 in', category: 'demmi' } },
            { title: 'फूल डिमाइ (Full Demmi)', slug: 'full-demmi', uniqueIdentifier: 'ps_full_demmi', orderby: 9, detail: { dimensions: '18 × 23 in', category: 'demmi' } },
            { title: '१२ × १८ इन्च (12 × 18)', slug: '12-18-inch', uniqueIdentifier: 'ps_12_18', orderby: 10, detail: { dimensions: '12 × 18 in', category: 'digital' } },
            { title: '१३ × १९ इन्च (13 × 19)', slug: '13-19-inch', uniqueIdentifier: 'ps_13_19', orderby: 11, detail: { dimensions: '13 × 19 in', category: 'digital' } },
            { title: 'लिगल (Legal)', slug: 'legal', uniqueIdentifier: 'ps_legal', orderby: 12, detail: { dimensions: '8.5 × 14 in', category: 'office' } },
            { title: 'लेटर (Letter)', slug: 'letter', uniqueIdentifier: 'ps_letter', orderby: 13, detail: { dimensions: '8.5 × 11 in', category: 'office' } },
          ];
          for (const ps of defaultPageSizes) {
            await repo.save(
              repo.create({
                group: 'page_size',
                uniqueIdentifier: ps.uniqueIdentifier,
                title: ps.title,
                slug: ps.slug,
                orderby: ps.orderby,
                isActive: true,
                detail: ps.detail,
              })
            );
          }
        }
      }

      const where = group ? { group } : {};
      return repo.find({
        where,
        order: { orderby: 'ASC', createdAt: 'ASC' },
      });
    }
    return [];
  }

  async createParameter(data: Partial<SetupParameterEntity>): Promise<SetupParameterEntity> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(SetupParameterEntity);
      const slug =
        data.slug ||
        (data.title || '')
          .toLowerCase()
          .replace(/\s+/g, '-')
          .replace(/[^a-zA-Z0-9\-_]/g, '') ||
        `param-${Date.now()}`;
      const uniqueIdentifier =
        data.uniqueIdentifier || `${data.group || 'gen'}_${slug}_${Math.floor(100 + Math.random() * 900)}`;

      const param = repo.create({
        group: data.group || 'other',
        uniqueIdentifier,
        title: data.title || 'शीर्षकविहीन',
        slug,
        orderby: data.orderby !== undefined ? Number(data.orderby) : 0,
        isActive: data.isActive !== undefined ? data.isActive : true,
        detail: data.detail || {},
      });
      return repo.save(param);
    }
    throw new Error('डाटाबेस जडान उपलब्ध छैन');
  }

  async updateParameter(
    id: string,
    data: Partial<SetupParameterEntity>
  ): Promise<SetupParameterEntity> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(SetupParameterEntity);
      const param = await repo.findOneBy({ id });
      if (!param) throw new Error('प्यारामिटर फेला परेन');

      if (data.title !== undefined) param.title = data.title;
      if (data.slug !== undefined) param.slug = data.slug;
      if (data.uniqueIdentifier !== undefined) param.uniqueIdentifier = data.uniqueIdentifier;
      if (data.orderby !== undefined) param.orderby = Number(data.orderby);
      if (data.isActive !== undefined) param.isActive = data.isActive;
      if (data.detail !== undefined) param.detail = data.detail;

      return repo.save(param);
    }
    throw new Error('डाटाबेस जडान उपलब्ध छैन');
  }

  async deleteParameter(id: string): Promise<boolean> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(SetupParameterEntity);
      const result = await repo.delete(id);
      return (result.affected || 0) > 0;
    }
    throw new Error('डाटाबेस जडान उपलब्ध छैन');
  }

  // -------------------------------------------------------------
  // Items Management (SKU, ACCOUNT_CODE, Title, Detail)
  // -------------------------------------------------------------
  async getItems(query?: string): Promise<ItemEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(ItemEntity);
      if (query && query.trim()) {
        const q = `%${query.trim()}%`;
        return repo.find({
          where: [
            { sku: ILike(q) },
            { accCode: ILike(q) },
            { title: ILike(q) },
            { detail: ILike(q) },
          ],
          order: { sku: 'ASC' },
        });
      }
      return repo.find({ order: { createdAt: 'DESC' } });
    }
    return [];
  }

  async createItem(data: Partial<ItemEntity>): Promise<ItemEntity> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(ItemEntity);
      const sku = data.sku?.trim() || `SKU-${Date.now().toString(36).toUpperCase()}`;
      const accCode = data.accCode?.trim() || '4010-GENERAL';

      const existing = await repo.findOneBy({ sku });
      if (existing) throw new Error(`SKU कोड '${sku}' पहिले नै अवस्थित छ।`);

      const item = repo.create({
        sku,
        accCode,
        title: data.title?.trim() || 'वस्तुको नाम',
        detail: data.detail?.trim() || undefined,
        category: data.category?.trim() || undefined,
        unitPrice: Number(data.unitPrice || 0),
        isActive: data.isActive !== undefined ? data.isActive : true,
      });
      return repo.save(item);
    }
    throw new Error('डाटाबेस जडान उपलब्ध छैन');
  }

  async updateItem(id: string, data: Partial<ItemEntity>): Promise<ItemEntity> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(ItemEntity);
      const item = await repo.findOneBy({ id });
      if (!item) throw new Error('वस्तु फेला परेन');

      if (data.sku !== undefined) item.sku = data.sku.trim();
      if (data.accCode !== undefined) item.accCode = data.accCode.trim();
      if (data.title !== undefined) item.title = data.title.trim();
      if (data.detail !== undefined) item.detail = data.detail.trim();
      if (data.category !== undefined) item.category = data.category.trim();
      if (data.unitPrice !== undefined) item.unitPrice = Number(data.unitPrice);
      if (data.isActive !== undefined) item.isActive = data.isActive;

      return repo.save(item);
    }
    throw new Error('डाटाबेस जडान उपलब्ध छैन');
  }

  async deleteItem(id: string): Promise<boolean> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(ItemEntity);
      const result = await repo.delete(id);
      return (result.affected || 0) > 0;
    }
    throw new Error('डाटाबेस जडान उपलब्ध छैन');
  }

  // -------------------------------------------------------------
  // Clients / Customers (ग्राहक दर्ता तथा व्यवस्थापन)
  // -------------------------------------------------------------
  async getCustomers(query?: string): Promise<CustomerEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(CustomerEntity);
      if (query && query.trim()) {
        const q = `%${query.trim()}%`;
        return repo.find({
          where: [
            { companyName: ILike(q) },
            { accountCode: ILike(q) },
            { contactPerson: ILike(q) },
            { mobile: ILike(q) },
            { pan: ILike(q) },
            { email: ILike(q) },
          ],
          take: 50,
          order: { createdAt: 'DESC' },
        });
      }
      return repo.find({ take: 100, order: { createdAt: 'DESC' } });
    }
    // Customers are master records.  Do not expose transient records when the
    // database is unavailable: they would disappear on the next server restart.
    return [];
  }

  async createCustomer(data: Partial<CustomerEntity>): Promise<CustomerEntity> {
    const fields = ['accountCode', 'companyName', 'contactPerson', 'pan', 'mobile', 'email', 'address'] as const;
    const normalized: Partial<CustomerEntity> = {};
    for (const field of fields) {
      if (data[field] != null && typeof data[field] !== 'string') throw new Error('ग्राहक विवरण मान्य छैन');
      normalized[field] = data[field]?.trim() || undefined;
    }
    if (!normalized.contactPerson) throw new Error('सम्पर्क व्यक्तिको नाम आवश्यक छ');
    for (const [field, limit] of Object.entries({ accountCode: 100, companyName: 180, contactPerson: 160, pan: 64, mobile: 80, email: 320 })) {
      if ((normalized[field as typeof fields[number]]?.length ?? 0) > limit) throw new Error('ग्राहक विवरणको लम्बाइ सीमा नाघ्यो');
    }
    data = normalized;
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(CustomerEntity);
      const customer = repo.create({
        accountCode: data.accountCode?.trim() || null,
        companyName: data.companyName?.trim() || undefined,
        contactPerson: data.contactPerson?.trim() || 'ग्राहक',
        pan: data.pan?.trim() || undefined,
        mobile: data.mobile?.trim() || undefined,
        email: data.email?.trim() || undefined,
        address: data.address?.trim() || undefined,
      });
      return repo.save(customer);
    }
    throw new Error('ग्राहक सुरक्षित गर्न डाटाबेस जडान आवश्यक छ');
  }

  async updateCustomer(id: string, data: Partial<CustomerEntity>): Promise<CustomerEntity> {
    if (data.accountCode != null && (typeof data.accountCode !== 'string' || data.accountCode.trim().length > 100)) throw new Error('Invalid account code');
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(CustomerEntity);
      const customer = await repo.findOneBy({ id });
      if (!customer) throw new Error('ग्राहक फेला परेन');

      if (data.accountCode !== undefined) customer.accountCode = data.accountCode?.trim() || null;
      if (data.companyName !== undefined) customer.companyName = data.companyName?.trim() || undefined;
      if (data.contactPerson !== undefined) customer.contactPerson = data.contactPerson?.trim() || customer.contactPerson;
      if (data.pan !== undefined) customer.pan = data.pan?.trim() || undefined;
      if (data.mobile !== undefined) customer.mobile = data.mobile?.trim() || undefined;
      if (data.email !== undefined) customer.email = data.email?.trim() || undefined;
      if (data.address !== undefined) customer.address = data.address?.trim() || undefined;

      return repo.save(customer);
    }
    throw new Error('ग्राहक अद्यावधिक गर्न डाटाबेस जडान आवश्यक छ');
  }

  async deleteCustomer(id: string): Promise<boolean> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(CustomerEntity);
      const result = await repo.delete(id);
      return (result.affected || 0) > 0;
    }
    throw new Error('ग्राहक हटाउन डाटाबेस जडान आवश्यक छ');
  }

  // -------------------------------------------------------------
  // Staff / Employees (कर्मचारी तथा अपरेटर सेटअप - RBAC)
  // -------------------------------------------------------------
  async getEmployees(): Promise<EmployeeEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(EmployeeEntity);
      return repo.find({
        relations: ['department', 'roleRecord'],
        order: { employeeCode: 'ASC' },
      });
    }
    throw new Error('Database connection is unavailable');
  }

  async createEmployee(data: EmployeeWriteData): Promise<EmployeeEntity> {
    if (data.accountCode != null && (typeof data.accountCode !== 'string' || data.accountCode.trim().length > 100)) throw new Error('Invalid account code');
    const code = `EMP-${Math.floor(100 + Math.random() * 900)}`;

    if (isDatabaseConnected) {
      if (!data.password || data.password.length < 10) throw new Error('Password must contain at least 10 characters');
      const repo = AppDataSource.getRepository(EmployeeEntity);
      let roleCode = data.role || 'user';
      if (data.roleId) {
        const roleRecord = await AppDataSource.getRepository(RoleEntity).findOneBy({ id: data.roleId });
        if (!roleRecord || !roleRecord.isActive) throw new Error('भूमिका फेला परेन वा निष्क्रिय छ');
        roleCode = roleRecord.code;
      }
      const username = data.username?.trim().toLowerCase() || (data.email ? data.email.split('@')[0].toLowerCase() : `emp_${Date.now().toString(36)}`);

      const newEmp = repo.create({
        employeeCode: code,
        passwordHash: new AuthService().hashPassword(data.password),
      accountCode: data.accountCode?.trim() || null,
        username,
        nameNepali: data.nameNepali || 'नयाँ कर्मचारी',
        email: data.email || undefined,
        phone: data.phone || '',
        departmentId: data.departmentId || undefined,
        designationNepali: data.designationNepali || 'कर्मचारी',
        role: roleCode,
        roleId: data.roleId || undefined,
        joiningDate: data.joiningDate || new Date().toISOString().split('T')[0],
        isActive: true,
      });

      const saved = await repo.save(newEmp);
      return repo.findOne({ where: { id: saved.id }, relations: ['department', 'roleRecord'] }) as Promise<EmployeeEntity>;
    }

    throw new Error('Database connection is unavailable');
    /* const username = data.username?.trim().toLowerCase() || (data.email ? data.email.split('@')[0].toLowerCase() : `emp_${Date.now().toString(36)}`);
    const fallbackRole = data.roleId ? this.inMemoryRoles.find(role => role.id === data.roleId) : undefined;
    if (data.roleId && !fallbackRole) throw new Error('भूमिका फेला परेन');
    const newEmp: any = {
      id: crypto.randomUUID ? crypto.randomUUID() : `emp-${Date.now()}`,
      employeeCode: code,
      accountCode: data.accountCode?.trim() || null,
      username,
      nameNepali: data.nameNepali || 'नयाँ कर्मचारी',
      email: data.email || undefined,
      phone: data.phone || '',
      departmentId: data.departmentId || undefined,
      designationNepali: data.designationNepali || 'कर्मचारी',
      role: fallbackRole?.code || data.role || 'user',
      roleId: data.roleId || undefined,
      joiningDate: data.joiningDate || new Date().toISOString().split('T')[0],
      isActive: true,
    };
    this.inMemoryEmployees.push(newEmp);
    return newEmp; */
  }

  async updateEmployee(id: string, data: EmployeeWriteData): Promise<EmployeeEntity> {
    if (data.accountCode !== undefined) {
      if (data.accountCode !== null && (typeof data.accountCode !== 'string' || data.accountCode.trim().length > 100)) throw new Error('Invalid account code');
      data.accountCode = data.accountCode?.trim() || null;
    }
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(EmployeeEntity);
      const emp = await repo.findOne({ where: { id }, relations: ['department'] });
      if (!emp) throw new Error('कर्मचारी फेला परेन');

      if (data.accountCode !== undefined) emp.accountCode = data.accountCode;
      if (data.roleId !== undefined) {
        const roleRecord = data.roleId ? await AppDataSource.getRepository(RoleEntity).findOneBy({ id: data.roleId }) : null;
        if (data.roleId && (!roleRecord || !roleRecord.isActive)) throw new Error('भूमिका फेला परेन वा निष्क्रिय छ');
        emp.roleId = data.roleId || undefined;
        if (roleRecord) emp.role = roleRecord.code;
      }
      if (data.username !== undefined) emp.username = data.username.trim().toLowerCase();
      if (data.nameNepali !== undefined) emp.nameNepali = data.nameNepali;
      if (data.email !== undefined) emp.email = data.email;
      if (data.phone !== undefined) emp.phone = data.phone;
      if (data.departmentId !== undefined) emp.departmentId = data.departmentId;
      if (data.designationNepali !== undefined) emp.designationNepali = data.designationNepali;
      if (data.role !== undefined) emp.role = data.role;
      if (data.isActive !== undefined) emp.isActive = data.isActive;
      if (data.password !== undefined) emp.passwordHash = new AuthService().hashPassword(data.password);

      await repo.save(emp);
      return repo.findOne({ where: { id }, relations: ['department'] }) as Promise<EmployeeEntity>;
    }

    throw new Error('Database connection is unavailable');
  }

  async deleteEmployee(id: string): Promise<boolean> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(EmployeeEntity);
      const emp = await repo.findOneBy({ id });
      if (!emp) throw new Error('कर्मचारी फेला परेन');
      await AppDataSource.transaction(async (manager) => {
        await manager.query('UPDATE "departments" SET "head_user_id" = NULL WHERE "head_user_id" = $1', [id]);
        emp.isActive = false;
        await manager.getRepository(EmployeeEntity).softRemove(emp);
      });
      return true;
    }
    throw new Error('Database connection is unavailable');
  }

  // -------------------------------------------------------------
  // Production Machines (Legacy helper proxying to parameters)
  // -------------------------------------------------------------
  async getProductionMachines(): Promise<any[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(SetupParameterEntity);
      const params = await repo.find({ where: { group: 'machine' }, order: { orderby: 'ASC' } });
      if (params.length > 0) {
        return params.map((p) => ({
          id: p.id,
          nameNepali: p.title,
          model: p.detail?.model || p.slug,
          uniqueIdentifier: p.uniqueIdentifier,
          slug: p.slug,
          orderby: p.orderby,
          isActive: p.isActive,
          createdAt: p.createdAt,
        }));
      }
      // Fallback to legacy production_machines table if not yet migrated
      const legacyRepo = AppDataSource.getRepository(ProductionMachineEntity);
      return legacyRepo.find({ order: { createdAt: 'DESC' } });
    }
    return [];
  }

  async createProductionMachine(data: Partial<ProductionMachineEntity> & { uniqueIdentifier?: string; slug?: string; orderby?: number }): Promise<any> {
    const slug = data.slug || (data.model ? data.model.toLowerCase().replace(/\s+/g, '-') : undefined);
    const param = await this.createParameter({
      group: 'machine',
      title: data.nameNepali,
      slug,
      uniqueIdentifier: data.uniqueIdentifier,
      orderby: data.orderby,
      isActive: data.isActive,
      detail: { model: data.model },
    });
    return {
      id: param.id,
      nameNepali: param.title,
      model: data.model,
      uniqueIdentifier: param.uniqueIdentifier,
      slug: param.slug,
      orderby: param.orderby,
      isActive: param.isActive,
      createdAt: param.createdAt,
    };
  }

  async updateProductionMachine(id: string, data: Partial<ProductionMachineEntity>): Promise<any> {
    return this.updateParameter(id, {
      title: data.nameNepali,
      isActive: data.isActive,
      detail: data.model ? { model: data.model } : undefined,
    });
  }

  async deleteProductionMachine(id: string): Promise<boolean> {
    return this.deleteParameter(id);
  }

  // -------------------------------------------------------------
  // Measurement Units (Legacy helper proxying to parameters)
  // -------------------------------------------------------------
  async getMeasurementUnits(): Promise<any[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(SetupParameterEntity);
      const params = await repo.find({ where: { group: 'measurement_unit' }, order: { orderby: 'ASC' } });
      if (params.length > 0) {
        return params.map((p) => ({
          id: p.id,
          nameNepali: p.title,
          abbreviation: p.slug,
          uniqueIdentifier: p.uniqueIdentifier,
          slug: p.slug,
          sortOrder: p.orderby,
          isActive: p.isActive,
        }));
      }
      const legacyRepo = AppDataSource.getRepository(MeasurementUnitEntity);
      return legacyRepo.find({ where: { isActive: true }, order: { sortOrder: 'ASC' } });
    }
    return [];
  }

  async createMeasurementUnit(data: Partial<MeasurementUnitEntity> & { uniqueIdentifier?: string }): Promise<any> {
    const param = await this.createParameter({
      group: 'measurement_unit',
      title: data.nameNepali,
      slug: data.abbreviation,
      uniqueIdentifier: data.uniqueIdentifier,
      orderby: data.sortOrder,
      isActive: true,
    });
    return {
      id: param.id,
      nameNepali: param.title,
      abbreviation: param.slug,
      uniqueIdentifier: param.uniqueIdentifier,
      slug: param.slug,
      sortOrder: param.orderby,
      isActive: param.isActive,
    };
  }

  // -------------------------------------------------------------
  // Departments & Order Types
  // -------------------------------------------------------------
  async getDepartments(): Promise<DepartmentEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(DepartmentEntity);
      return repo.find({ where: { isActive: true }, order: { sortOrder: 'ASC' } });
    }
    throw new Error('Database connection is unavailable');
  }

  async createDepartment(data: Partial<DepartmentEntity>): Promise<DepartmentEntity> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(DepartmentEntity);
      const code = data.code?.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
      if (!code || !data.nameNepali?.trim()) throw new Error('विभाग कोड र नाम आवश्यक छ');
      const dept = repo.create({ ...data, color: normalizeDepartmentColor(data.color), code, nameNepali: data.nameNepali.trim(), sortOrder: Number(data.sortOrder || 0), headUserId: data.headUserId || undefined });
      return repo.save(dept);
    }
    const code = data.code?.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    if (!code || !data.nameNepali?.trim()) throw new Error('विभाग कोड र नाम आवश्यक छ');
    if (this.inMemoryDepartments.some(department => department.code === code)) throw new Error('विभाग कोड पहिले नै प्रयोग भएको छ');
    const department = Object.assign(new DepartmentEntity(), { ...data, color: normalizeDepartmentColor(data.color), id: `dept-${Date.now()}`, code, nameNepali: data.nameNepali.trim(), headUserId: data.headUserId || undefined, isActive: true, sortOrder: Number(data.sortOrder ?? this.inMemoryDepartments.length) });
    this.inMemoryDepartments.push(department);
    return department;
  }

  async updateDepartment(id: string, data: Partial<DepartmentEntity>): Promise<DepartmentEntity> {
    const normalize = (department: DepartmentEntity) => {
      if (data.code !== undefined) department.code = data.code.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
      if (data.nameNepali !== undefined) department.nameNepali = data.nameNepali.trim();
      if (data.sortOrder !== undefined) department.sortOrder = Number(data.sortOrder);
      if (data.headUserId !== undefined) department.headUserId = data.headUserId || undefined;
      if (data.color !== undefined) department.color = normalizeDepartmentColor(data.color);
      return department;
    };
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(DepartmentEntity);
      const department = await repo.findOneBy({ id });
      if (!department) throw new Error('विभाग फेला परेन');
      return repo.save(normalize(department));
    }
    const department = this.inMemoryDepartments.find(item => item.id === id);
    if (!department) throw new Error('विभाग फेला परेन');
    return normalize(department);
  }

  async deleteDepartment(id: string): Promise<void> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(DepartmentEntity);
      const department = await repo.findOneBy({ id });
      if (!department) throw new Error('विभाग फेला परेन');
      department.isActive = false;
      department.archivedAt = new Date();
      await repo.save(department);
      return;
    }
    const department = this.inMemoryDepartments.find(item => item.id === id);
    if (!department) throw new Error('विभाग फेला परेन');
    department.isActive = false;
  }

  async getRoles(): Promise<RoleEntity[]> {
    if (!isDatabaseConnected) throw new Error('Database connection is unavailable');
    return AppDataSource.getRepository(RoleEntity).find({ where: { isActive: true }, relations: ['departmentRecord'], order: { sortOrder: 'ASC', nameNepali: 'ASC' } });
  }

  async createRole(data: Partial<RoleEntity>): Promise<RoleEntity> {
    if (!isDatabaseConnected) {
      throw new Error('Database connection is unavailable');
      /*
      const code = data.code?.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
      if (!code || !data.nameNepali?.trim() || !data.nameEnglish?.trim()) throw new Error('भूमिका कोड र दुवै नाम आवश्यक छन्');
      if (this.inMemoryRoles.some(role => role.code === code)) throw new Error('भूमिका कोड पहिले नै प्रयोग भएको छ');
      const role = Object.assign(new RoleEntity(), { ...data, id: `role-${Date.now()}`, code, nameNepali: data.nameNepali.trim(), nameEnglish: data.nameEnglish.trim(), department: data.department || 'सामान्य', departmentId: data.departmentId || null, sortOrder: this.inMemoryRoles.length, isActive: true });
      this.inMemoryRoles.push(role);
      return role; */
    }
    const code = data.code?.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    if (!code || !data.nameNepali?.trim() || !data.nameEnglish?.trim()) throw new Error('भूमिका कोड र दुवै नाम आवश्यक छन्');
    if (data.departmentId) {
      const department = await AppDataSource.getRepository(DepartmentEntity).findOneBy({ id: data.departmentId });
      if (!department) throw new Error('विभाग फेला परेन');
    }
    const repo = AppDataSource.getRepository(RoleEntity);
    const role = repo.create({ ...data, code, nameNepali: data.nameNepali.trim(), nameEnglish: data.nameEnglish.trim(), departmentId: data.departmentId || null, department: data.department || 'सामान्य' });
    return repo.save(role);
  }

  async updateRole(id: string, data: Partial<RoleEntity>): Promise<RoleEntity> {
    const normalize = (role: RoleEntity) => {
      if (data.code !== undefined) role.code = data.code.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
      if (data.nameNepali !== undefined) role.nameNepali = data.nameNepali.trim();
      if (data.nameEnglish !== undefined) role.nameEnglish = data.nameEnglish.trim();
      if (data.description !== undefined) role.description = data.description || undefined;
      if (data.departmentId !== undefined) role.departmentId = data.departmentId || null;
      return role;
    };
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(RoleEntity);
      const role = await repo.findOneBy({ id });
      if (!role) throw new Error('भूमिका फेला परेन');
      return repo.save(normalize(role));
    }
    throw new Error('Database connection is unavailable');
    /* const role = this.inMemoryRoles.find(item => item.id === id);
    if (!role) throw new Error('भूमिका फेला परेन');
    return normalize(role); */
  }

  async deleteRole(id: string): Promise<void> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(RoleEntity);
      const role = await repo.findOneBy({ id });
      if (!role) throw new Error('भूमिका फेला परेन');
      role.isActive = false;
      await repo.save(role);
      return;
    }
    /* const role = this.inMemoryRoles.find(item => item.id === id);
    if (!role) throw new Error('भूमिका फेला परेन');
    role.isActive = false; */
  }

  async getOrderTypes(): Promise<OrderTypeEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(OrderTypeEntity);
      return repo.find({
        where: { isActive: true },
        relations: ['workflowTemplate', 'workflowTemplate.steps', 'workflowTemplate.steps.department'],
        order: { nameNepali: 'ASC' },
      });
    }
    return [];
  }

  async createOrderType(data: Partial<OrderTypeEntity>): Promise<OrderTypeEntity> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(OrderTypeEntity);
      const type = repo.create(data);
      return repo.save(type);
    }
    throw new Error('डाटाबेस जडान उपलब्ध छैन');
  }

  async getWorkflowTemplates(): Promise<WorkflowTemplateEntity[]> {
    if (!isDatabaseConnected) return [];
    const repo = AppDataSource.getRepository(WorkflowTemplateEntity);
    const templates = await repo.find({
      where: { isActive: true },
      relations: ['steps', 'steps.department'],
      order: { isDefault: 'DESC', nameNepali: 'ASC' },
    });
    templates.forEach((t) => {
      if (t.steps) {
        t.steps.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      }
    });
    return templates;
  }

  async createWorkflowTemplate(data: {
    code?: string;
    nameNepali: string;
    description?: string;
    isActive?: boolean;
    isDefault?: boolean;
    steps?: Array<{
      departmentId: string;
      sortOrder?: number;
      requiredRole?: string;
    }>;
  }): Promise<WorkflowTemplateEntity> {
    if (!isDatabaseConnected) throw new Error('डाटाबेस जडान उपलब्ध छैन');
    const repo = AppDataSource.getRepository(WorkflowTemplateEntity);
    const stepRepo = AppDataSource.getRepository(WorkflowTemplateStepEntity);

    if (!data.nameNepali || !data.nameNepali.trim()) {
      throw new Error('कार्यप्रवाह ढाँचाको नाम आवश्यक छ');
    }

    const code =
      data.code && data.code.trim()
        ? data.code.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_')
        : `wt_${Date.now()}`;

    if (data.isDefault) {
      await repo.update({}, { isDefault: false });
    }

    const template = repo.create({
      code,
      nameNepali: data.nameNepali.trim(),
      description: data.description?.trim() || undefined,
      isActive: data.isActive !== false,
      isDefault: Boolean(data.isDefault),
    });

    const saved = await repo.save(template);

    if (data.steps && data.steps.length > 0) {
      const stepEntities = data.steps.map((s, idx) =>
        stepRepo.create({
          workflowTemplateId: saved.id,
          departmentId: s.departmentId,
          sortOrder: s.sortOrder ?? idx + 1,
          requiredRole: s.requiredRole || 'admin',
        })
      );
      await stepRepo.save(stepEntities);
    }

    const result = await repo.findOne({
      where: { id: saved.id },
      relations: ['steps', 'steps.department'],
    });
    if (result?.steps) {
      result.steps.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    }
    return result!;
  }

  async updateWorkflowTemplate(
    id: string,
    data: {
      code?: string;
      nameNepali?: string;
      description?: string;
      isActive?: boolean;
      isDefault?: boolean;
      steps?: Array<{
        departmentId: string;
        sortOrder?: number;
        requiredRole?: string;
      }>;
    }
  ): Promise<WorkflowTemplateEntity> {
    if (!isDatabaseConnected) throw new Error('डाटाबेस जडान उपलब्ध छैन');
    const repo = AppDataSource.getRepository(WorkflowTemplateEntity);
    const stepRepo = AppDataSource.getRepository(WorkflowTemplateStepEntity);

    const template = await repo.findOne({ where: { id }, relations: ['steps'] });
    if (!template) throw new Error('कार्यप्रवाह ढाँचा फेला परेन');

    if (data.nameNepali !== undefined) template.nameNepali = data.nameNepali.trim();
    if (data.code !== undefined && data.code.trim()) {
      template.code = data.code.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    }
    if (data.description !== undefined) template.description = data.description.trim() || undefined;
    if (data.isActive !== undefined) template.isActive = data.isActive;

    if (data.isDefault) {
      await repo.update({}, { isDefault: false });
      template.isDefault = true;
    } else if (data.isDefault !== undefined) {
      template.isDefault = data.isDefault;
    }

    await repo.save(template);

    if (data.steps !== undefined) {
      await stepRepo.delete({ workflowTemplateId: id });
      if (data.steps.length > 0) {
        const stepEntities = data.steps.map((s, idx) =>
          stepRepo.create({
            workflowTemplateId: id,
            departmentId: s.departmentId,
            sortOrder: s.sortOrder ?? idx + 1,
            requiredRole: s.requiredRole || 'admin',
          })
        );
        await stepRepo.save(stepEntities);
      }
    }

    const updated = await repo.findOne({
      where: { id },
      relations: ['steps', 'steps.department'],
    });
    if (updated?.steps) {
      updated.steps.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    }
    return updated!;
  }

  async deleteWorkflowTemplate(id: string): Promise<void> {
    if (!isDatabaseConnected) throw new Error('डाटाबेस जडान उपलब्ध छैन');
    const repo = AppDataSource.getRepository(WorkflowTemplateEntity);
    const template = await repo.findOne({ where: { id } });
    if (!template) throw new Error('कार्यप्रवाह ढाँचा फेला परेन');
    template.isActive = false;
    await repo.save(template);
  }

  // -------------------------------------------------------------------
  // Company Info & Dispatch Metadata (कम्पनी विवरण तथा डिस्प्याच कन्स्ट्यान्टहरू)
  // -------------------------------------------------------------------
  async getCompanyInfoMap(): Promise<Record<string, string>> {
    const fallback: Record<string, string> = {
      company_name: 'प्रिन्टफ्लो डिजिटल प्रेस',
      company_name_en: 'PrintFlow Digital Press',
      address: 'काठमाडौं, नेपाल',
      dispatch_from: 'मुख्य शाखा, काठमाडौं',
      pan: '६००००००००',
      vat: '६००००००००',
      phone: '०१-४४०००००, ९८००००००००',
      email: 'info@printflow.com',
      website: 'www.printflow.com',
      dispatch_prefix: 'DB-२०८१-',
      dispatch_suffix: '',
      dispatch_sn_pad: '3',
      dispatch_terms: 'यो कागजात प्रिन्टफ्लो कम्प्युटर प्रणालीबाट उत्पन्न गरिएको आधिकारीक डिस्प्याच चलानी बिल हो।',
      authorized_signatory_name: 'अधिकारिक प्रतिनिधि',
    };

    if (!isDatabaseConnected && !AppDataSource.isInitialized) {
      return fallback;
    }

    try {
      const companyRepo = AppDataSource.getRepository(CompanyEntity);
      const company = await companyRepo.findOne({ where: { isDefault: true, isActive: true } })
        || await companyRepo.findOne({ where: { isActive: true }, order: { createdAt: 'ASC' } });
      if (!company) return fallback;

      const map: Record<string, string> = {
        company_name: company.name || fallback.company_name,
        company_name_en: company.nameEn ?? fallback.company_name_en,
        address: company.address ?? fallback.address,
        dispatch_from: company.dispatchFrom ?? fallback.dispatch_from,
        pan: company.pan ?? fallback.pan,
        vat: company.vat ?? fallback.vat,
        phone: company.phone ?? fallback.phone,
        email: company.email ?? fallback.email,
        website: company.website ?? fallback.website,
        authorized_signatory_name: company.authorizedSignatoryName ?? fallback.authorized_signatory_name,
        dispatch_prefix: company.dispatchPrefix ?? fallback.dispatch_prefix,
        dispatch_suffix: company.dispatchSuffix ?? fallback.dispatch_suffix,
        dispatch_sn_pad: String(company.dispatchSnPad || fallback.dispatch_sn_pad),
        dispatch_terms: company.dispatchTerms ?? fallback.dispatch_terms,
      };
      const metadata = await AppDataSource.getRepository(CompanyMetadataEntity).find({ where: { companyId: company.id } });
      for (const entry of metadata) {
        if (!(entry.key in map)) map[entry.key] = entry.value ?? '';
      }
      return map;
    } catch (err) {
      console.error('Error fetching company info:', err);
      return fallback;
    }
  }

  async updateCompanyInfo(entries: Record<string, string>): Promise<Record<string, string>> {
    if (!isDatabaseConnected && !AppDataSource.isInitialized) throw new Error('डाटाबेस जडान उपलब्ध छैन');
    await AppDataSource.transaction(async (manager) => {
      const companyRepo = manager.getRepository(CompanyEntity);
      const metadataRepo = manager.getRepository(CompanyMetadataEntity);
      const company = await companyRepo.findOne({ where: { isDefault: true, isActive: true } })
        || await companyRepo.findOne({ where: { isActive: true }, order: { createdAt: 'ASC' } });
      if (!company) throw new Error('कम्पनी फेला परेन');

      const fields: Record<string, keyof CompanyEntity> = {
        company_name: 'name',
        company_name_en: 'nameEn',
        address: 'address',
        dispatch_from: 'dispatchFrom',
        pan: 'pan',
        vat: 'vat',
        phone: 'phone',
        email: 'email',
        website: 'website',
        authorized_signatory_name: 'authorizedSignatoryName',
        dispatch_prefix: 'dispatchPrefix',
        dispatch_suffix: 'dispatchSuffix',
        dispatch_terms: 'dispatchTerms',
      };

      for (const [key, value] of Object.entries(entries || {})) {
        const cleanKey = key.trim();
        if (!cleanKey) continue;
        const stringValue = value == null ? '' : String(value);
        if (cleanKey === 'dispatch_sn_pad') {
          const pad = Number(stringValue);
          if (!Number.isInteger(pad) || pad < 1) throw new Error('चलानी नम्बरको Padding कम्तीमा १ हुनुपर्छ');
          company.dispatchSnPad = pad;
          continue;
        }
        const field = fields[cleanKey];
        if (field) {
          (company as any)[field] = cleanKey === 'company_name' ? stringValue.trim() || company.name : stringValue;
          continue;
        }

        const existing = await metadataRepo.findOne({ where: { companyId: company.id, key: cleanKey } });
        if (existing) {
          existing.value = stringValue;
          await metadataRepo.save(existing);
        } else {
          await metadataRepo.save(metadataRepo.create({ companyId: company.id, key: cleanKey, value: stringValue }));
        }
      }
      await companyRepo.save(company);
    });
    return this.getCompanyInfoMap();
  }

  async getNextDispatchNumberPreview(companyId?: string): Promise<{ nextNumber: string; prefix: string; suffix: string; sn: number; companyId?: string }> {
    const toNepaliDigits = (num: number | string) =>
      String(num).replace(/[0-9]/g, (d) => ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'][parseInt(d, 10)]);

    if (isDatabaseConnected || AppDataSource.isInitialized) {
      const companyRepo = AppDataSource.getRepository(CompanyEntity);
      let company: CompanyEntity | null = null;
      if (companyId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(companyId)) {
        company = await companyRepo.findOne({ where: { id: companyId } });
      }
      if (!company) {
        company = await companyRepo.findOne({ where: { isDefault: true, isActive: true } })
          || await companyRepo.findOne({ where: { isActive: true }, order: { createdAt: 'ASC' } });
      }

      if (company) {
        const prefix = company.dispatchPrefix ?? 'DB-२०८१-';
        const suffix = company.dispatchSuffix ?? '';
        const padLength = Math.max(1, Number(company.dispatchSnPad) || 3);
        const seqRepo = AppDataSource.getRepository(CompanyChalaniSequenceEntity);
        const seq = await seqRepo.findOne({ where: { companyId: company.id } });
        const sn = (seq?.lastNumber ?? 0) + 1;
        const padded = toNepaliDigits(String(sn).padStart(padLength, '0'));
        return {
          nextNumber: `${prefix}${padded}${suffix}`,
          prefix,
          suffix,
          sn,
          companyId: company.id,
        };
      }
    }

    const info = await this.getCompanyInfoMap();
    const prefix = info.dispatch_prefix ?? 'DB-२०८१-';
    const suffix = info.dispatch_suffix ?? '';
    const padLength = Math.max(1, parseInt(info.dispatch_sn_pad || '3', 10) || 3);

    let sn = 1;
    if (isDatabaseConnected || AppDataSource.isInitialized) {
      try {
        const seqResult = await AppDataSource.query(
          "SELECT last_value, is_called FROM dispatch_order_number_seq;"
        );
        if (seqResult && seqResult[0]) {
          const lastVal = Number(seqResult[0].last_value) || 0;
          const isCalled = seqResult[0].is_called;
          sn = isCalled ? lastVal + 1 : lastVal;
        }
      } catch {
        sn = 1;
      }
    }

    const padded = toNepaliDigits(String(sn).padStart(padLength, '0'));
    const nextNumber = `${prefix}${padded}${suffix}`;

    return {
      nextNumber,
      prefix,
      suffix,
      sn,
    };
  }

  // -------------------------------------------------------------
  // Multi-Company Management (कम्पनी व्यवस्थापन र स्वतन्त्र चलानी)
  // -------------------------------------------------------------
  async getCompanies(): Promise<Array<CompanyEntity & { metadata: Record<string, string>; lastChalaniNumber: number; nextChalaniNumber: number }>> {
    if (!isDatabaseConnected && !AppDataSource.isInitialized) return [];
    const companyRepo = AppDataSource.getRepository(CompanyEntity);
    const metaRepo = AppDataSource.getRepository(CompanyMetadataEntity);
    const seqRepo = AppDataSource.getRepository(CompanyChalaniSequenceEntity);

    const companies = await companyRepo.find({
      where: { isActive: true },
      order: { isDefault: 'DESC', createdAt: 'ASC' },
    });

    const allMeta = await metaRepo.find();
    const allSeq = await seqRepo.find();

    const metaByCompany = new Map<string, Record<string, string>>();
    for (const m of allMeta) {
      if (!metaByCompany.has(m.companyId)) metaByCompany.set(m.companyId, {});
      metaByCompany.get(m.companyId)![m.key] = m.value ?? '';
    }

    const seqByCompany = new Map<string, number>();
    for (const s of allSeq) {
      seqByCompany.set(s.companyId, Number(s.lastNumber) || 0);
    }

    return companies.map((c) => {
      const last = seqByCompany.get(c.id) ?? 0;
      return {
        ...c,
        logo: this.normalizeCompanyLogoUrl(c.logo),
        metadata: metaByCompany.get(c.id) || {},
        lastChalaniNumber: last,
        nextChalaniNumber: last + 1,
      };
    });
  }

  async createCompany(data: Partial<CompanyEntity> & { metadata?: Record<string, string> }) {
    if (!isDatabaseConnected && !AppDataSource.isInitialized) throw new Error('डाटाबेस जडान उपलब्ध छैन');
    const name = data.name?.trim();
    if (!name) throw new Error('कम्पनीको नाम अनिवार्य छ।');

    return AppDataSource.transaction(async (manager) => {
      const companyRepo = manager.getRepository(CompanyEntity);
      const seqRepo = manager.getRepository(CompanyChalaniSequenceEntity);
      const metaRepo = manager.getRepository(CompanyMetadataEntity);

      if (data.isDefault) {
        await companyRepo.update({}, { isDefault: false });
      }

      const rawCode = data.code?.trim() || name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9\-_]/g, '') || `comp-${Date.now()}`;
      const existingCode = await companyRepo.findOne({ where: { code: rawCode } });
      const finalCode = existingCode ? `${rawCode}-${Date.now().toString().slice(-4)}` : rawCode;

      const company = companyRepo.create({
        name,
        nameEn: data.nameEn?.trim() || '',
        code: finalCode,
        pan: data.pan?.trim() || '',
        vat: data.vat?.trim() || '',
        address: data.address?.trim() || '',
        dispatchFrom: data.dispatchFrom?.trim() || '',
        phone: data.phone?.trim() || '',
        email: data.email?.trim() || '',
        website: data.website?.trim() || '',
        authorizedSignatoryName: data.authorizedSignatoryName?.trim() || 'अधिकारिक प्रतिनिधि',
        dispatchPrefix: data.dispatchPrefix !== undefined ? String(data.dispatchPrefix) : 'DB-२०८१-',
        dispatchSuffix: data.dispatchSuffix !== undefined ? String(data.dispatchSuffix) : '',
        dispatchSnPad: Math.max(1, Number(data.dispatchSnPad) || 3),
        dispatchTerms: data.dispatchTerms || 'यो कागजात प्रिन्टफ्लो कम्प्युटर प्रणालीबाट उत्पन्न गरिएको आधिकारीक डिस्प्याच चलानी बिल हो।',
        isDefault: Boolean(data.isDefault),
        isActive: true,
      });

      const saved = await companyRepo.save(company);

      // Initialize Chalani sequence at 0 so first Chalani is 1
      await seqRepo.save(seqRepo.create({ companyId: saved.id, lastNumber: 0 }));

      if (data.metadata && typeof data.metadata === 'object') {
        for (const [k, v] of Object.entries(data.metadata)) {
          const cleanK = k.trim();
          if (!cleanK) continue;
          await metaRepo.save(metaRepo.create({ companyId: saved.id, key: cleanK, value: String(v ?? '') }));
        }
      }

      return {
        ...saved,
        metadata: data.metadata || {},
        lastChalaniNumber: 0,
        nextChalaniNumber: 1,
      };
    });
  }

  async updateCompany(id: string, data: Partial<CompanyEntity> & { metadata?: Record<string, string> }) {
    if (!isDatabaseConnected && !AppDataSource.isInitialized) throw new Error('डाटाबेस जडान उपलब्ध छैन');

    return AppDataSource.transaction(async (manager) => {
      const companyRepo = manager.getRepository(CompanyEntity);
      const metaRepo = manager.getRepository(CompanyMetadataEntity);
      const seqRepo = manager.getRepository(CompanyChalaniSequenceEntity);

      const company = await companyRepo.findOne({ where: { id } });
      if (!company) throw new Error('कम्पनी फेला परेन');

      if (data.isDefault === true) {
        await companyRepo.update({}, { isDefault: false });
      }

      if (data.name !== undefined) company.name = data.name.trim() || company.name;
      if (data.nameEn !== undefined) company.nameEn = data.nameEn;
      if (data.pan !== undefined) company.pan = data.pan;
      if (data.vat !== undefined) company.vat = data.vat;
      if (data.address !== undefined) company.address = data.address;
      if (data.dispatchFrom !== undefined) company.dispatchFrom = data.dispatchFrom;
      if (data.phone !== undefined) company.phone = data.phone;
      if (data.email !== undefined) company.email = data.email;
      if (data.website !== undefined) company.website = data.website;
      if (data.authorizedSignatoryName !== undefined) company.authorizedSignatoryName = data.authorizedSignatoryName;
      if (data.dispatchPrefix !== undefined) company.dispatchPrefix = data.dispatchPrefix;
      if (data.dispatchSuffix !== undefined) company.dispatchSuffix = data.dispatchSuffix;
      if (data.dispatchSnPad !== undefined) company.dispatchSnPad = Math.max(1, Number(data.dispatchSnPad) || 3);
      if (data.dispatchTerms !== undefined) company.dispatchTerms = data.dispatchTerms;
      if (data.isDefault !== undefined) company.isDefault = data.isDefault;

      const saved = await companyRepo.save(company);

      // Update company-specific metadata if provided (replace keys for this company only)
      if (data.metadata && typeof data.metadata === 'object') {
        const existingRows = await metaRepo.find({ where: { companyId: saved.id } });
        const incomingKeys = new Set(Object.keys(data.metadata).map((k) => k.trim()).filter(Boolean));
        for (const row of existingRows) {
          if (!incomingKeys.has(row.key)) {
            await metaRepo.remove(row);
          }
        }
        for (const [k, v] of Object.entries(data.metadata)) {
          const cleanK = k.trim();
          if (!cleanK) continue;
          const existing = existingRows.find((r) => r.key === cleanK);
          if (existing) {
            existing.value = String(v ?? '');
            await metaRepo.save(existing);
          } else {
            await metaRepo.save(metaRepo.create({ companyId: saved.id, key: cleanK, value: String(v ?? '') }));
          }
        }
      }

      const finalMetaRows = await metaRepo.find({ where: { companyId: saved.id } });
      const metadata: Record<string, string> = {};
      for (const r of finalMetaRows) metadata[r.key] = r.value ?? '';

      const seq = await seqRepo.findOne({ where: { companyId: saved.id } });
      const last = Number(seq?.lastNumber) || 0;

      return {
        ...saved,
        logo: this.normalizeCompanyLogoUrl(saved.logo),
        metadata,
        lastChalaniNumber: last,
        nextChalaniNumber: last + 1,
      };
    });
  }

  async deleteCompany(id: string): Promise<boolean> {
    if (!isDatabaseConnected && !AppDataSource.isInitialized) throw new Error('डाटाबेस जडान उपलब्ध छैन');
    const companyRepo = AppDataSource.getRepository(CompanyEntity);
    const all = await companyRepo.find({ where: { isActive: true } });
    if (all.length <= 1) {
      throw new Error('कम्तीमा एउटा कम्पनी प्रणालीमा रहनुपर्छ।');
    }
    const target = all.find((c) => c.id === id);
    if (!target) throw new Error('कम्पनी फेला परेन');
    await companyRepo.softDelete(id);
    if (target.isDefault) {
      const nextDefault = all.find((c) => c.id !== id);
      if (nextDefault) {
        nextDefault.isDefault = true;
        await companyRepo.save(nextDefault);
      }
    }
    return true;
  }

  private normalizeCompanyLogoUrl(logo?: string | null): string | null {
    if (!logo) return null;
    if (logo.startsWith('/uploads/company-logos/')) {
      return `/api/v1/public/company-logos/${path.basename(logo)}`;
    }
    return logo;
  }

  private removeExistingLogoFiles(logoUrl?: string | null) {
    if (!logoUrl) return;
    if (logoUrl.startsWith('/uploads/company-logos/') || logoUrl.startsWith('/api/v1/public/company-logos/')) {
      const filename = path.basename(logoUrl);
      const candidates = [
        path.join(env.uploadsDir, 'company-logos', filename),
        path.resolve(process.cwd(), 'uploads', 'company-logos', filename),
      ];
      for (const p of candidates) {
        if (fs.existsSync(p)) {
          try {
            fs.unlinkSync(p);
          } catch {
            // ignore cleanup error
          }
        }
      }
    }
  }

  async uploadCompanyLogo(id: string, dataUrl: string) {
    if (!isDatabaseConnected && !AppDataSource.isInitialized) throw new Error('डाटाबेस जडान उपलब्ध छैन');
    const companyRepo = AppDataSource.getRepository(CompanyEntity);
    const company = await companyRepo.findOne({ where: { id } });
    if (!company) throw new Error('कम्पनी फेला परेन');

    const normalizedDataUrl = String(dataUrl || '').trim();
    const match = /^data:(image\/(?:png|jpeg|jpg|webp|svg\+xml));base64,([A-Za-z0-9+/=]+)$/i.exec(normalizedDataUrl);
    if (!match) {
      throw new Error('अमान्य छवि ढाँचा। कृपया PNG, JPG, WEBP वा SVG फाइल अपलोड गर्नुहोस्।');
    }

    const mimeType = match[1].toLowerCase();
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, 'base64');

    const maxBytes = 2 * 1024 * 1024; // 2MB
    if (buffer.length === 0 || buffer.length > maxBytes) {
      throw new Error('लोगो फाइलको आकार २ MB भन्दा कम हुनुपर्छ।');
    }

    const extMap: Record<string, string> = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/webp': 'webp',
      'image/svg+xml': 'svg',
    };
    const ext = extMap[mimeType] || 'png';

    const logosDir = path.join(env.uploadsDir, 'company-logos');
    if (!fs.existsSync(logosDir)) {
      fs.mkdirSync(logosDir, { recursive: true });
    }

    this.removeExistingLogoFiles(company.logo);

    const filename = `${company.id}-${Date.now()}.${ext}`;
    const filePath = path.join(logosDir, filename);
    fs.writeFileSync(filePath, buffer);

    company.logo = `/api/v1/public/company-logos/${filename}`;
    company.logoData = normalizedDataUrl;
    const saved = await companyRepo.save(company);
    return {
      ...saved,
      logoData: undefined,
    };
  }

  async deleteCompanyLogo(id: string) {
    if (!isDatabaseConnected && !AppDataSource.isInitialized) throw new Error('डाटाबेस जडान उपलब्ध छैन');
    const companyRepo = AppDataSource.getRepository(CompanyEntity);
    const company = await companyRepo.findOne({ where: { id } });
    if (!company) throw new Error('कम्पनी फेला परेन');

    this.removeExistingLogoFiles(company.logo);

    company.logo = null;
    company.logoData = null;
    const saved = await companyRepo.save(company);
    return {
      ...saved,
      logoData: undefined,
    };
  }

  async getCompanyLogoFile(filename: string): Promise<{ buffer: Buffer; contentType: string } | null> {
    const safeName = path.basename(String(filename || '').trim());
    if (!safeName) return null;

    const extToMime: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.svg': 'image/svg+xml',
    };

    const diskCandidates = [
      path.join(env.uploadsDir, 'company-logos', safeName),
      path.resolve(process.cwd(), 'uploads', 'company-logos', safeName),
    ];

    for (const filePath of diskCandidates) {
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(safeName).toLowerCase();
        return {
          buffer: fs.readFileSync(filePath),
          contentType: extToMime[ext] || 'application/octet-stream',
        };
      }
    }

    // Fallback to DB logo_data if local file is missing (e.g. after a hosting redeploy)
    if (isDatabaseConnected || AppDataSource.isInitialized) {
      const companyRepo = AppDataSource.getRepository(CompanyEntity);
      const idPrefix = /^([0-9a-fA-F-]{36})-/.exec(safeName)?.[1];
      const qb = companyRepo.createQueryBuilder('company').addSelect('company.logoData');
      if (idPrefix) {
        qb.where('company.id = :id', { id: idPrefix });
      } else {
        qb.where('company.logo LIKE :pattern', { pattern: `%${safeName}%` });
      }
      const company = await qb.getOne();
      if (company?.logoData) {
        const match = /^data:(image\/(?:png|jpeg|jpg|webp|svg\+xml));base64,([A-Za-z0-9+/=]+)$/i.exec(
          company.logoData.trim()
        );
        if (match) {
          const contentType = match[1].toLowerCase();
          const buffer = Buffer.from(match[2], 'base64');
          try {
            const logosDir = path.join(env.uploadsDir, 'company-logos');
            if (!fs.existsSync(logosDir)) fs.mkdirSync(logosDir, { recursive: true });
            fs.writeFileSync(path.join(logosDir, safeName), buffer);
          } catch {
            // ignore disk cache errors
          }
          return { buffer, contentType };
        }
      }
    }

    return null;
  }
}

export const settingsService = new SettingsService();
