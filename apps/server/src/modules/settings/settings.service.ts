import { AppDataSource, isDatabaseConnected } from '../../database/data-source';
import { DepartmentEntity } from './department.entity';
import { OrderTypeEntity } from './order-type.entity';
import { CustomerEntity } from './customer.entity';
import { ProductionMachineEntity } from './machine.entity';
import { MeasurementUnitEntity } from './measurement-unit.entity';
import { SetupParameterEntity } from './setup-parameter.entity';
import { ItemEntity } from './item.entity';
import { EmployeeEntity } from '../payroll/employee.entity';
import { ILike } from 'typeorm';

export class SettingsService {
  // -------------------------------------------------------------
  // Role-Based Permissions Management (Admin Configurable)
  // -------------------------------------------------------------
  async getRolePermissionsMatrix() {
    const { SYSTEM_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } = await import('../auth/auth.service');
    const repo = AppDataSource.getRepository(SetupParameterEntity);
    const stored = await repo.find({ where: { group: 'role_permissions' } });

    const rolesList: { key: string; label: string; dept: string }[] = [
      { key: 'admin', label: 'प्रशासक (Admin)', dept: 'सम्पूर्ण प्रणाली नियन्त्रण' },
      { key: 'design', label: 'डिजाइनर (Design)', dept: 'डिजाइन तथा सीटीपी शाखा' },
      { key: 'print', label: 'मेसिन अपरेटर (Print)', dept: 'अफसेट छपाई प्रेस' },
      { key: 'post_print', label: 'फिनिसर / बाइन्डर (Post-Print)', dept: 'बाइन्डिङ तथा कटर' },
      { key: 'delivery', label: 'डेलिभरी अधिकृत (Delivery)', dept: 'वितरण तथा डिस्प्याच' },
      { key: 'accounting', label: 'लेखापाल (Accountant)', dept: 'बिलिङ तथा वित्तीय शाखा' },
    ];

    const roles = rolesList.map((r) => {
      if (r.key === 'admin') {
        return { ...r, permissions: SYSTEM_PERMISSIONS.map((p) => p.key) };
      }
      const found = stored.find((s) => s.slug === r.key);
      const perms = found?.detail?.permissions || (DEFAULT_ROLE_PERMISSIONS as Record<string, string[]>)[r.key] || [];
      return { ...r, permissions: perms };
    });

    return {
      permissionsList: SYSTEM_PERMISSIONS,
      roles,
    };
  }

  async updateRolePermissions(role: string, permissions: string[]) {
    if (role === 'admin') {
      throw new Error('प्रशासक (Admin) का सबै अनुमतिहरू अपरिवर्तनीय हुन्छन्।');
    }
    const repo = AppDataSource.getRepository(SetupParameterEntity);
    let param = await repo.findOne({ where: { group: 'role_permissions', slug: role } });

    if (!param) {
      param = repo.create({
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

    await repo.save(param);
    return { role, permissions };
  }

  async resetRolePermissions() {
    const { DEFAULT_ROLE_PERMISSIONS } = await import('../auth/auth.service');
    const repo = AppDataSource.getRepository(SetupParameterEntity);

    for (const [role, perms] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      if (role === 'admin') continue;
      let param = await repo.findOne({ where: { group: 'role_permissions', slug: role } });
      if (!param) {
        param = repo.create({
          group: 'role_permissions',
          title: `अनुमति (${role})`,
          slug: role,
          uniqueIdentifier: `role_perm_${role}`,
          orderby: 10,
          isActive: true,
          detail: { permissions: perms },
        });
      } else {
        param.detail = { permissions: perms };
      }
      await repo.save(param);
    }
    return { reset: true };
  }

  // -------------------------------------------------------------
  // Unified Setup Parameters (Machines, Measurement Units, Finishing)
  // -------------------------------------------------------------
  async getParameters(group?: string): Promise<SetupParameterEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(SetupParameterEntity);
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
    return [];
  }

  async createCustomer(data: Partial<CustomerEntity>): Promise<CustomerEntity> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(CustomerEntity);
      const customer = repo.create({
        companyName: data.companyName?.trim() || undefined,
        contactPerson: data.contactPerson?.trim() || 'ग्राहक',
        pan: data.pan?.trim() || undefined,
        mobile: data.mobile?.trim() || undefined,
        email: data.email?.trim() || undefined,
        address: data.address?.trim() || undefined,
      });
      return repo.save(customer);
    }
    throw new Error('डाटाबेस जडान उपलब्ध छैन');
  }

  async updateCustomer(id: string, data: Partial<CustomerEntity>): Promise<CustomerEntity> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(CustomerEntity);
      const customer = await repo.findOneBy({ id });
      if (!customer) throw new Error('ग्राहक फेला परेन');

      if (data.companyName !== undefined) customer.companyName = data.companyName?.trim() || undefined;
      if (data.contactPerson !== undefined) customer.contactPerson = data.contactPerson?.trim() || customer.contactPerson;
      if (data.pan !== undefined) customer.pan = data.pan?.trim() || undefined;
      if (data.mobile !== undefined) customer.mobile = data.mobile?.trim() || undefined;
      if (data.email !== undefined) customer.email = data.email?.trim() || undefined;
      if (data.address !== undefined) customer.address = data.address?.trim() || undefined;

      return repo.save(customer);
    }
    throw new Error('डाटाबेस जडान उपलब्ध छैन');
  }

  async deleteCustomer(id: string): Promise<boolean> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(CustomerEntity);
      const result = await repo.delete(id);
      return (result.affected || 0) > 0;
    }
    throw new Error('डाटाबेस जडान उपलब्ध छैन');
  }

  // -------------------------------------------------------------
  // Staff / Employees (कर्मचारी तथा अपरेटर सेटअप - RBAC)
  // -------------------------------------------------------------
  async getEmployees(): Promise<EmployeeEntity[]> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(EmployeeEntity);
      return repo.find({
        relations: ['department'],
        order: { employeeCode: 'ASC' },
      });
    }
    return [];
  }

  async createEmployee(data: Partial<EmployeeEntity>): Promise<EmployeeEntity> {
    const code = `EMP-${Math.floor(100 + Math.random() * 900)}`;

    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(EmployeeEntity);
      const username = data.username?.trim().toLowerCase() || (data.email ? data.email.split('@')[0].toLowerCase() : `emp_${Date.now().toString(36)}`);

      const newEmp = repo.create({
        employeeCode: code,
        username,
        nameNepali: data.nameNepali || 'नयाँ कर्मचारी',
        email: data.email || undefined,
        phone: data.phone || '',
        departmentId: data.departmentId || undefined,
        designationNepali: data.designationNepali || 'कर्मचारी',
        role: data.role || 'design',
        monthlyBaseSalary: Number(data.monthlyBaseSalary || 25000),
        hourlyRate: Number(data.hourlyRate || 150),
        joiningDate: data.joiningDate || new Date().toISOString().split('T')[0],
        isActive: true,
      });

      const saved = await repo.save(newEmp);
      return repo.findOne({ where: { id: saved.id }, relations: ['department'] }) as Promise<EmployeeEntity>;
    }
    throw new Error('डाटाबेस जडान उपलब्ध छैन');
  }

  async updateEmployee(id: string, data: Partial<EmployeeEntity>): Promise<EmployeeEntity> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(EmployeeEntity);
      const emp = await repo.findOne({ where: { id }, relations: ['department'] });
      if (!emp) throw new Error('कर्मचारी फेला परेन');

      if (data.username !== undefined) emp.username = data.username.trim().toLowerCase();
      if (data.nameNepali !== undefined) emp.nameNepali = data.nameNepali;
      if (data.email !== undefined) emp.email = data.email;
      if (data.phone !== undefined) emp.phone = data.phone;
      if (data.departmentId !== undefined) emp.departmentId = data.departmentId;
      if (data.designationNepali !== undefined) emp.designationNepali = data.designationNepali;
      if (data.role !== undefined) emp.role = data.role;
      if (data.isActive !== undefined) emp.isActive = data.isActive;

      await repo.save(emp);
      return repo.findOne({ where: { id }, relations: ['department'] }) as Promise<EmployeeEntity>;
    }
    throw new Error('डाटाबेस जडान उपलब्ध छैन');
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
    return [];
  }

  async createDepartment(data: Partial<DepartmentEntity>): Promise<DepartmentEntity> {
    if (isDatabaseConnected) {
      const repo = AppDataSource.getRepository(DepartmentEntity);
      const dept = repo.create(data);
      return repo.save(dept);
    }
    throw new Error('डाटाबेस जडान उपलब्ध छैन');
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
}

export const settingsService = new SettingsService();
