import { AuthService, DEFAULT_ROLE_PERMISSIONS } from '../modules/auth/auth.service';
import { SetupParameterEntity } from '../modules/settings/setup-parameter.entity';
import { AppDataSource } from './data-source';
import { DepartmentEntity } from '../modules/settings/department.entity';
import { EmployeeEntity } from '../modules/payroll/employee.entity';
import { MeasurementUnitEntity } from '../modules/settings/measurement-unit.entity';
import { ProductionMachineEntity } from '../modules/settings/machine.entity';
import { WorkflowTemplateEntity, WorkflowTemplateStepEntity } from '../modules/settings/workflow-template.entity';
import { OrderTypeEntity } from '../modules/settings/order-type.entity';
import { AccountEntity } from '../modules/accounting/account.entity';
import { PaperStockEntity } from '../modules/print-ops/paper-stock.entity';
import { RoleEntity } from '../modules/settings/role.entity';
import { ModulePermissionEntity } from '../modules/settings/module-permission.entity';
import { APP_MODULES, DEFAULT_ROLES } from '../config/app_modules';

export async function seedDatabase(): Promise<void> {
  console.log('🌱 [Seeder] Checking and seeding master enterprise data...');

  const deptRepo = AppDataSource.getRepository(DepartmentEntity);
  const empRepo = AppDataSource.getRepository(EmployeeEntity);
  const unitRepo = AppDataSource.getRepository(MeasurementUnitEntity);
  const machineRepo = AppDataSource.getRepository(ProductionMachineEntity);
  const templateRepo = AppDataSource.getRepository(WorkflowTemplateEntity);
  const stepRepo = AppDataSource.getRepository(WorkflowTemplateStepEntity);
  const orderTypeRepo = AppDataSource.getRepository(OrderTypeEntity);
  const accountRepo = AppDataSource.getRepository(AccountEntity);
  const stockRepo = AppDataSource.getRepository(PaperStockEntity);

  // 1. Seed Workflow Departments
  const existingDepts = await deptRepo.count();
  let deptsMap = new Map<string, DepartmentEntity>();

  if (existingDepts === 0) {
    console.log('🌱 Seeding departments...');
    const deptsToInsert = [
        { code: 'admin', nameNepali: 'प्रशासन तथा व्यवस्थापन', iconKey: 'shield', color: '#e2e8f0', sortOrder: 10 },
        { code: 'design', nameNepali: 'डिजाइन शाखा (Design)', iconKey: 'palette', color: '#dbeafe', sortOrder: 20 },
        { code: 'print', nameNepali: 'छपाई तथा प्रेस शाखा (Print)', iconKey: 'printer', color: '#dcfce7', sortOrder: 30 },
        { code: 'post_print', nameNepali: 'बाइन्डिङ तथा फिनिसिङ (Finishing)', iconKey: 'package-check', color: '#fef3c7', sortOrder: 40 },
        { code: 'delivery', nameNepali: 'डेलिभरी तथा वितरण (Dispatch)', iconKey: 'truck', color: '#fce7f3', sortOrder: 50 },
        { code: 'accounting', nameNepali: 'लेखा तथा बिलिङ शाखा (Accounts)', iconKey: 'file-text', color: '#ede9fe', sortOrder: 60 },
    ];
    for (const d of deptsToInsert) {
      const saved = await deptRepo.save(deptRepo.create(d));
      deptsMap.set(saved.code, saved);
    }
  } else {
    const all = await deptRepo.find();
    all.forEach((d) => deptsMap.set(d.code, d));
  }

  // 2. Seed Measurement Units
  const existingUnits = await unitRepo.count();
  if (existingUnits === 0) {
    console.log('🌱 Seeding measurement units...');
    await unitRepo.save([
      unitRepo.create({ nameNepali: 'थान (Pcs)', abbreviation: 'थान', sortOrder: 10 }),
      unitRepo.create({ nameNepali: 'प्रति (Copies)', abbreviation: 'प्रति', sortOrder: 20 }),
      unitRepo.create({ nameNepali: 'रिम (Reams)', abbreviation: 'रिम', sortOrder: 30 }),
      unitRepo.create({ nameNepali: 'इन्च (Inches)', abbreviation: 'इन्च', sortOrder: 40 }),
      unitRepo.create({ nameNepali: 'सेट (Sets)', abbreviation: 'सेट', sortOrder: 50 }),
    ]);
  }

  // 3. Seed Production Machines
  const existingMachines = await machineRepo.count();
  if (existingMachines === 0) {
    console.log('🌱 Seeding production machines...');
    await machineRepo.save([
      machineRepo.create({ nameNepali: 'हाइडेल्बर्ग ४-कलर अफसेट (Speedmaster)', model: 'SM-74' }),
      machineRepo.create({ nameNepali: 'सिंगल कलर कोर्ड अफसेट मेसिन (KORD 64)', model: 'KORD-64' }),
      machineRepo.create({ nameNepali: 'पोलार हाइड्रोलिक कटर (Polar High-Speed Cutter)', model: 'Polar-115' }),
      machineRepo.create({ nameNepali: 'अटोमेटिक थर्मल लेमिनेसन मेसिन (Thermal Lamination)', model: 'TL-520' }),
      machineRepo.create({ nameNepali: 'लेजर कटिङ तथा स्टाम्प मेसिन (Laser Engraver & Stamp)', model: 'LZR-400' }),
    ]);
  }

  // 4. Seed Workflow Templates & Steps (Refinement 5: requiredRole)
  const existingTemplates = await templateRepo.count();
  let generalTemplate: WorkflowTemplateEntity | null = null;
  let bookTemplate: WorkflowTemplateEntity | null = null;
  let stampTemplate: WorkflowTemplateEntity | null = null;

  if (existingTemplates === 0) {
    console.log('🌱 Seeding workflow templates & handoff steps...');
    // General Print Workflow
    generalTemplate = await templateRepo.save(
      templateRepo.create({
        code: 'general_print',
        nameNepali: 'सामान्य छपाई कार्यप्रवाह (Standard Print)',
        description: 'डिजाइन ➔ छपाई ➔ फिनिसिङ ➔ डेलिभरी',
        isDefault: true,
      })
    );

    const designDept = deptsMap.get('design');
    const printDept = deptsMap.get('print');
    const postDept = deptsMap.get('post_print');
    const delDept = deptsMap.get('delivery');

    if (designDept && printDept && postDept && delDept) {
      await stepRepo.save([
        stepRepo.create({ workflowTemplateId: generalTemplate.id, departmentId: designDept.id, requiredRole: 'design', sortOrder: 10 }),
        stepRepo.create({ workflowTemplateId: generalTemplate.id, departmentId: printDept.id, requiredRole: 'print', sortOrder: 20 }),
        stepRepo.create({ workflowTemplateId: generalTemplate.id, departmentId: postDept.id, requiredRole: 'post_print', sortOrder: 30 }),
        stepRepo.create({ workflowTemplateId: generalTemplate.id, departmentId: delDept.id, requiredRole: 'delivery', sortOrder: 40 }),
      ]);
    }

    // Book Publishing Workflow
    bookTemplate = await templateRepo.save(
      templateRepo.create({
        code: 'book_publishing',
        nameNepali: 'पुस्तक तथा पत्रिका कार्यप्रवाह (Book Publishing)',
        description: 'डिजाइन ➔ प्लेट ➔ छपाई ➔ फोल्डिङ तथा बाइन्डिङ ➔ डेलिभरी',
        isDefault: false,
      })
    );
    if (designDept && printDept && postDept && delDept) {
      await stepRepo.save([
        stepRepo.create({ workflowTemplateId: bookTemplate.id, departmentId: designDept.id, requiredRole: 'design', sortOrder: 10 }),
        stepRepo.create({ workflowTemplateId: bookTemplate.id, departmentId: printDept.id, requiredRole: 'print', sortOrder: 20 }),
        stepRepo.create({ workflowTemplateId: bookTemplate.id, departmentId: postDept.id, requiredRole: 'post_print', sortOrder: 30 }),
        stepRepo.create({ workflowTemplateId: bookTemplate.id, departmentId: delDept.id, requiredRole: 'delivery', sortOrder: 40 }),
      ]);
    }

    // Stamp Production Workflow
    stampTemplate = await templateRepo.save(
      templateRepo.create({
        code: 'stamp_production',
        nameNepali: 'रबर तथा नाइलन छाप कार्यप्रवाह (Stamp Making)',
        description: 'डिजाइन ➔ लेजर कटिङ / माउन्टिङ ➔ डेलिभरी',
        isDefault: false,
      })
    );
    if (designDept && postDept && delDept) {
      await stepRepo.save([
        stepRepo.create({ workflowTemplateId: stampTemplate.id, departmentId: designDept.id, requiredRole: 'design', sortOrder: 10 }),
        stepRepo.create({ workflowTemplateId: stampTemplate.id, departmentId: postDept.id, requiredRole: 'post_print', sortOrder: 20 }),
        stepRepo.create({ workflowTemplateId: stampTemplate.id, departmentId: delDept.id, requiredRole: 'delivery', sortOrder: 30 }),
      ]);
    }
  } else {
    generalTemplate = await templateRepo.findOneBy({ isDefault: true });
  }

  // 5. Seed Order Types
  const existingTypes = await orderTypeRepo.count();
  if (existingTypes === 0 && generalTemplate) {
    console.log('🌱 Seeding multi-nature order types...');
    await orderTypeRepo.save([
      orderTypeRepo.create({
        code: 'print',
        nameNepali: 'सामान्य छपाई (General Print)',
        nature: 'ब्रोसर, पम्प्लेट, लेटरहेड तथा सामान्य पाना छपाई',
        formKey: 'print',
        formSchema: { showProductionGrid: true, fields: [] },
        workflowTemplateId: generalTemplate.id,
        isDefault: true,
      }),
      orderTypeRepo.create({
        code: 'book',
        nameNepali: 'पुस्तक तथा पत्रिका (Book & Periodical)',
        nature: 'बहु-पृष्ठीय पुस्तक, म्यागजिन, डायरी तथा पुस्तिका',
        formKey: 'book',
        formSchema: {
          showProductionGrid: false,
          fields: [
            { key: 'bookBinding', label: 'बाइन्डिङको किसिम', type: 'select', options: ['परफेक्ट बाइन्डिङ (गम)', 'स्टेपल / स्याडल स्टिच', 'हार्ड कभर / केस बाइन्डिङ', 'स्पाइरल बाइन्डिङ'] },
            { key: 'bookPageCount', label: 'जम्मा भित्री पृष्ठ संख्या', type: 'number', placeholder: 'उदा. १२८' },
            { key: 'bookCoverMaterial', label: 'कभर कागज (GSM)', type: 'text', placeholder: 'उदा. ३०० GSM आर्ट कार्ड' },
            { key: 'bookInsideMaterial', label: 'भित्री पृष्ठ कागज', type: 'text', placeholder: 'उदा. ८० GSM मेपलिथोस' },
            { key: 'bookColourMode', label: 'रंग ढाँचा (Colour)', type: 'select', options: ['४ रंग (Full Colour)', 'एक रंग (Black & White)', 'कभर रंगिन + भित्री १ रंग'] },
          ],
        },
        workflowTemplateId: bookTemplate ? bookTemplate.id : generalTemplate.id,
        isDefault: false,
      }),
      orderTypeRepo.create({
        code: 'calendar',
        nameNepali: 'क्यालेन्डर (Calendar)',
        nature: 'भित्ते क्यालेन्डर, टेबल क्यालेन्डर तथा पकेट क्यालेन्डर',
        formKey: 'calendar',
        formSchema: {
          showProductionGrid: false,
          fields: [
            { key: 'calendarYear', label: 'क्यालेन्डर वर्ष', type: 'text', required: true, placeholder: 'उदा. २०८३ / २०२७' },
            { key: 'calendarFormat', label: 'क्यालेन्डर ढाँचा', type: 'select', options: ['भित्ते क्यालेन्डर (१ पाना)', 'भित्ते क्यालेन्डर (६ पाना)', 'भित्ते क्यालेन्डर (१२ पाना)', 'टेबल क्यालेन्डर (स्ट्यान्ड)'] },
            { key: 'calendarBinding', label: 'पट्टि / वाइर-ओ बाइन्डिङ', type: 'text', placeholder: 'उदा. मेटल टिन पट्टि / डबल वाइर-ओ' },
          ],
        },
        workflowTemplateId: generalTemplate.id,
        isDefault: false,
      }),
      orderTypeRepo.create({
        code: 'stamp',
        nameNepali: 'रबर तथा नाइलन छाप (Stamp)',
        nature: 'सरकारी तथा निजी कार्यालय छाप, व्यक्तिगत दस्तखत छाप',
        formKey: 'stamp',
        formSchema: {
          showProductionGrid: false,
          fields: [
            { key: 'stampText', label: 'छापमा रहने अक्षर / विवरण', type: 'textarea', required: true, placeholder: 'छापमा लेखिने पूरा व्यहोरा' },
            { key: 'stampType', label: 'छापको प्रकार', type: 'select', options: ['सेल्फ-इङ्किङ छाप (Flash Stamp)', 'साधारण रबर छाप (काठको हेन्डल)', 'नाइलन छाप (Dater)'] },
            { key: 'stampSize', label: 'साइज (मिमी/इन्च)', type: 'text', required: true, placeholder: 'उदा. ४० मिमी गोलो वा १ x २ इन्च' },
            { key: 'stampInkColour', label: 'मसीको रंग (Ink Colour)', type: 'select', options: ['निलो (Blue)', 'कालो (Black)', 'रातो (Red)', 'बैजनी (Violet)'] },
          ],
        },
        workflowTemplateId: stampTemplate ? stampTemplate.id : generalTemplate.id,
        isDefault: false,
      }),
    ]);
  }

  // 6. Seed Employees with linked department & roles (Refinement 3: passwordHash select:false)
  const existingEmployees = await empRepo.count();
  if (existingEmployees === 0) {
    console.log('🌱 Seeding staff and employees across departments...');
    const adminDept = deptsMap.get('admin');
    const designDept = deptsMap.get('design');
    const printDept = deptsMap.get('print');
    const postDept = deptsMap.get('post_print');
    const delDept = deptsMap.get('delivery');
    const accDept = deptsMap.get('accounting');

    await empRepo.save([
      empRepo.create({
        employeeCode: 'EMP-१०१',
        nameNepali: 'प्रशासक (System Admin)',
        email: 'admin@printflow.local',
        phone: '९८४१०००००१',
        departmentId: adminDept?.id,
        designationNepali: 'प्रबन्ध निर्देशक (Managing Director)',
        role: 'admin',
        joiningDate: '2023-01-01',
        isActive: true,
      }),
      empRepo.create({
        employeeCode: 'EMP-१०२',
        nameNepali: 'सुनिता महर्जन',
        email: 'sunita@printflow.local',
        phone: '९८५१०९८७६५',
        departmentId: designDept?.id,
        designationNepali: 'वरिष्ठ ग्राफिक तथा लेआउट डिजाइनर',
        role: 'design',
        joiningDate: '2024-02-15',
        isActive: true,
      }),
      empRepo.create({
        employeeCode: 'EMP-१०३',
        nameNepali: 'रमेश अधिकारी',
        email: 'ramesh@printflow.local',
        phone: '९८४१२३४५६७',
        departmentId: printDept?.id,
        designationNepali: 'प्रमुख अफसेट मेसिन अपरेटर (Master Operator)',
        role: 'print',
        joiningDate: '2023-06-10',
        isActive: true,
      }),
      empRepo.create({
        employeeCode: 'EMP-१०४',
        nameNepali: 'हरिप्रसाद दाहाल',
        email: 'hari@printflow.local',
        phone: '९८१२३४५६७८',
        departmentId: postDept?.id,
        designationNepali: 'बाइन्डिङ तथा कटर इन्चार्ज',
        role: 'post_print',
        joiningDate: '2024-04-01',
        isActive: true,
      }),
      empRepo.create({
        employeeCode: 'EMP-१०५',
        nameNepali: 'विकास श्रेष्ठ',
        email: 'bikas@printflow.local',
        phone: '९८४१००११२२',
        departmentId: delDept?.id,
        designationNepali: 'डेलिभरी तथा वितरण अधिकृत',
        role: 'delivery',
        joiningDate: '2024-08-01',
        isActive: true,
      }),
      empRepo.create({
        employeeCode: 'EMP-१०६',
        nameNepali: 'कृष्णमान तुलाधर',
        email: 'krishna@printflow.local',
        phone: '९८०१२३४५६७',
        departmentId: accDept?.id,
        designationNepali: 'वरिष्ठ लेखापाल (Senior Accountant)',
        role: 'accounting',
        joiningDate: '2023-11-01',
        isActive: true,
      }),
    ]);
  }

  // 7. Seed Chart of Accounts
  const existingAccounts = await accountRepo.count();
  if (existingAccounts === 0) {
    console.log('🌱 Seeding chart of accounts...');
    await accountRepo.save([
      accountRepo.create({ accountNumber: '१०१०', nameNepali: 'नगद तथा बैंक मौज्दात (Cash & Bank)', type: 'सम्पत्ति', balance: 650000 }),
      accountRepo.create({ accountNumber: '१०२०', nameNepali: 'ग्राहकबाट लिन बाँकी (Accounts Receivable)', type: 'सम्पत्ति', balance: 225000 }),
      accountRepo.create({ accountNumber: '२०१०', nameNepali: 'मूल्य अभिवृद्धि कर दायित्व (VAT Payable १३%)', type: 'दायित्व', balance: 68900 }),
      accountRepo.create({ accountNumber: '३०१०', nameNepali: 'छपाई सेवा आम्दानी (Printing Revenue)', type: 'आम्दानी', balance: 840000 }),
      accountRepo.create({ accountNumber: '४०१०', nameNepali: 'कागज तथा मसी खर्च (Paper & Ink Expense)', type: 'खर्च', balance: 310000 }),
      accountRepo.create({ accountNumber: '४०२०', nameNepali: 'कर्मचारी तलब तथा ज्याला खर्च (Salary Expense)', type: 'खर्च', balance: 262000 }),
    ]);
  }

  // 8. Seed Paper Stocks
  const existingStocks = await stockRepo.count();
  if (existingStocks === 0) {
    console.log('🌱 Seeding initial paper stock...');
    await stockRepo.save([
      stockRepo.create({ paperName: 'सेन्चुरी आर्ट पेपर (Century Art Paper)', gsm: 130, sheetSize: '२३ x ३६ इन्च', reamsAvailable: 85, minThreshold: 15, ratePerReam: 3200, status: 'पर्याप्त' }),
      stockRepo.create({ paperName: 'बल्लारपुर सुपर म्याट पेपर (Bilt Matt)', gsm: 100, sheetSize: '२० x ३० इन्च', reamsAvailable: 8, minThreshold: 10, ratePerReam: 2400, status: 'न्यून' }),
      stockRepo.create({ paperName: 'क्लासिक लिनेन कार्ड बोर्ड (Linen Board)', gsm: 300, sheetSize: '२२ x २८ इन्च', reamsAvailable: 52, minThreshold: 12, ratePerReam: 4500, status: 'पर्याप्त' }),
      stockRepo.create({ paperName: 'मेपलिथोस बुक पेपर (Maplitho Paper)', gsm: 70, sheetSize: '२३ x ३६ इन्च', reamsAvailable: 6, minThreshold: 20, ratePerReam: 1800, status: 'न्यून' }),
    ]);
  }

  
  // 9. Seed Passwords and Role Permissions
  try {
    const authService = new AuthService();
    const defaultHash = authService.hashPassword('printflow123');

    // Update any employee missing passwordHash
    const allEmployees = await empRepo.find({ select: ['id', 'email', 'passwordHash'] });
    for (const emp of allEmployees) {
      if (!emp.passwordHash) {
        await empRepo.update(emp.id, { passwordHash: defaultHash });
      }
    }

    // 9. Seed Roles, Module Permissions, Passwords
    const roleRepo = AppDataSource.getRepository(RoleEntity);
    const permRepo = AppDataSource.getRepository(ModulePermissionEntity);

    // Seed roles
    for (const defRole of DEFAULT_ROLES) {
      const existingRole = await roleRepo.findOne({ where: { code: defRole.code } });
      if (!existingRole) {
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
    }

    // Link employee.roleId
    const allRoles = await roleRepo.find();
    const roleMap = new Map<string, RoleEntity>();
    allRoles.forEach((r) => roleMap.set(r.code, r));

    const employeesToUpdate = await empRepo.find();
    for (const emp of employeesToUpdate) {
      if (!emp.roleId && roleMap.has(emp.role)) {
        emp.roleId = roleMap.get(emp.role)!.id;
        await empRepo.save(emp);
      }
    }

    // Seed module_permission
    for (const [roleCode, defaultPerms] of Object.entries(DEFAULT_ROLE_PERMISSIONS) as [string, string[]][]) {
      const role = roleMap.get(roleCode);
      if (!role) continue;
      const isAdmin = roleCode === 'admin';

      for (const mod of APP_MODULES) {
        for (const perm of mod.permissions) {
          const isGranted = isAdmin || defaultPerms.includes(perm.key);
          const existing = await permRepo.findOne({
            where: { roleId: role.id, permissionKey: perm.key },
          });
          if (!existing) {
            await permRepo.save(
              permRepo.create({
                roleId: role.id,
                moduleKey: mod.code,
                permissionKey: perm.key,
                isGranted,
              })
            );
          }
        }
      }
    }

    // Seed default role permissions into setup_parameters for backward compatibility
    const paramRepo = AppDataSource.getRepository(SetupParameterEntity);
    for (const [role, perms] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      if (role === 'admin') continue;
      const existing = await paramRepo.findOne({ where: { group: 'role_permissions', slug: role } });
      if (!existing) {
        await paramRepo.save(
          paramRepo.create({
            group: 'role_permissions',
            title: `अनुमति (${role})`,
            slug: role,
            uniqueIdentifier: `role_perm_${role}`,
            orderby: 10,
            isActive: true,
            detail: { permissions: perms },
          })
        );
      }
    }
  } catch (authSeedErr: any) {
    console.warn('⚠️ [Auth Seeding Notice]', authSeedErr.message);
  }

  console.log('✅ [Seeder] Master enterprise data seeding completed successfully!');
}
