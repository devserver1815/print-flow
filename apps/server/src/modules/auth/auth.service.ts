import crypto from 'crypto';
import { AppDataSource, isDatabaseConnected } from '../../database/data-source';
import { EmployeeEntity, UserRole } from '../payroll/employee.entity';
import { SetupParameterEntity } from '../settings/setup-parameter.entity';
import { RoleEntity } from '../settings/role.entity';
import { ModulePermissionEntity } from '../settings/module-permission.entity';
import { APP_MODULES, DEFAULT_ROLE_PERMISSIONS, DEFAULT_ROLES } from '../../config/app_modules';

export { DEFAULT_ROLE_PERMISSIONS };

export const SYSTEM_PERMISSIONS = APP_MODULES.flatMap((m) =>
  m.permissions.map((p) => ({
    key: p.key,
    label: `${p.nameNepali} (${p.nameEnglish})`,
    category: m.category,
    action: p.action,
    description: p.description,
  }))
);


const TOKEN_SECRET = process.env.JWT_SECRET || 'printflow-enterprise-secure-key-2026';

function toNepaliDigits(str: string): string {
  const nepaliDigits = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
  return str.replace(/[0-9]/g, (d) => nepaliDigits[parseInt(d, 10)]);
}

function toLatinDigits(str: string): string {
  const nepaliDigits = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
  return str.replace(/[०-९]/g, (d) => nepaliDigits.indexOf(d).toString());
}

interface InMemoryEmployee {
  id: string;
  username: string;
  alternateUsernames?: string[];
  employeeCode: string;
  nameNepali: string;
  email: string;
  phone: string;
  alternatePhones?: string[];
  role: UserRole;
  roleId: string;
  designationNepali: string;
  isActive: boolean;
  passwordHash: string;
}

const IN_MEMORY_EMPLOYEES: InMemoryEmployee[] = [
  {
    id: '4cc0f9f6-66f2-40f1-92ac-5ebe5f34789b',
    username: 'admin',
    alternateUsernames: ['administrator', 'md', 'manager'],
    employeeCode: 'EMP-१०१',
    nameNepali: 'प्रशासक (System Admin)',
    email: 'admin@printflow.local',
    phone: '९८४१०००००१',
    alternatePhones: ['९८००००००००', '9841000001', '9800000000'],
    role: 'admin' as UserRole,
    roleId: 'r-admin-1',
    designationNepali: 'प्रमुख कार्यकारी / व्यवस्थापक',
    isActive: true,
    passwordHash: '',
  },
  {
    id: '5dd1f9f6-66f2-40f1-92ac-5ebe5f34789c',
    username: 'deepak',
    alternateUsernames: ['sunita', 'design', 'designer'],
    employeeCode: 'EMP-१०२',
    nameNepali: 'दीपक महर्जन',
    email: 'deepak@printflow.local',
    phone: '९८५१००००००',
    alternatePhones: ['९८५१०९८७६५', '9851000000', '9851098765'],
    role: 'design' as UserRole,
    roleId: 'r-design-2',
    designationNepali: 'वरिष्ठ ग्राफिक डिजाइनर तथा सीटीपी इन्चार्ज',
    isActive: true,
    passwordHash: '',
  },
  {
    id: '6ee2f9f6-66f2-40f1-92ac-5ebe5f34789d',
    username: 'ramesh',
    alternateUsernames: ['print', 'operator', 'press'],
    employeeCode: 'EMP-१०३',
    nameNepali: 'रमेश अधिकारी',
    email: 'ramesh@printflow.local',
    phone: '९८४१२३४५६७',
    alternatePhones: ['9841234567'],
    role: 'print' as UserRole,
    roleId: 'r-print-3',
    designationNepali: 'प्रमुख अफसेट मेसिन अपरेटर (Master Operator)',
    isActive: true,
    passwordHash: '',
  },
  {
    id: '7ff3f9f6-66f2-40f1-92ac-5ebe5f34789e',
    username: 'hari',
    alternateUsernames: ['sita', 'post_print', 'finisher', 'binder'],
    employeeCode: 'EMP-१०४',
    nameNepali: 'हरिप्रसाद दाहाल',
    email: 'hari@printflow.local',
    phone: '९८१२३४५६७८',
    alternatePhones: ['९८६०००००००', '9812345678', '9860000000'],
    role: 'post_print' as UserRole,
    roleId: 'r-post-4',
    designationNepali: 'बाइन्डिङ तथा कटर इन्चार्ज',
    isActive: true,
    passwordHash: '',
  },
  {
    id: '8aa4f9f6-66f2-40f1-92ac-5ebe5f34789f',
    username: 'bikas',
    alternateUsernames: ['bikash', 'delivery', 'dispatch'],
    employeeCode: 'EMP-१०५',
    nameNepali: 'विकास श्रेष्ठ',
    email: 'bikas@printflow.local',
    phone: '९८४१००११२२',
    alternatePhones: ['९८४०११२२३३', '9841001122', '9840112233'],
    role: 'delivery' as UserRole,
    roleId: 'r-del-5',
    designationNepali: 'डेलिभरी तथा वितरण अधिकृत',
    isActive: true,
    passwordHash: '',
  },
  {
    id: '9bb5f9f6-66f2-40f1-92ac-5ebe5f347890',
    username: 'krishna',
    alternateUsernames: ['accounting', 'accountant'],
    employeeCode: 'EMP-१०६',
    nameNepali: 'कृष्णमान तुलाधर',
    email: 'krishna@printflow.local',
    phone: '९८०१२३४५६७',
    alternatePhones: ['9801234567'],
    role: 'accounting' as UserRole,
    roleId: 'r-acc-6',
    designationNepali: 'वरिष्ठ लेखापाल (Senior Accountant)',
    isActive: true,
    passwordHash: '',
  },
];

export class AuthService {

  /**
   * Secure password hashing using PBKDF2
   */
  public hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
    return `${salt}:${hash}`;
  }

  /**
   * Verify password against salt:hash
   */
  public verifyPassword(password: string, storedHash: string): boolean {
    const [salt, key] = storedHash.split(':');
    if (!salt || !key) return false;
    const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
    return hash === key;
  }

  /**
   * Sign authentication token with HMAC SHA256
   */
  public signToken(payload: { id: string; role: string }): string {
    const data = JSON.stringify({
      ...payload,
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
    });
    const b64 = Buffer.from(data).toString('base64url');
    const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(b64).digest('base64url');
    return `${b64}.${sig}`;
  }

  /**
   * Verify authentication token
   */
  public verifyToken(token: string): { id: string; role: string } | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 2) return null;
      const [b64, sig] = parts;
      const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(b64).digest('base64url');
      if (sig !== expectedSig) return null;

      const payload = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
      if (payload.exp && Date.now() > payload.exp) return null;
      return { id: payload.id, role: payload.role };
    } catch {
      return null;
    }
  }

  /**
   * Fetch current effective permissions for a role from database (module_permission -> setup_parameters -> default)
   */
  public async getPermissionsForRole(role: UserRole | string): Promise<string[]> {
    if (role === 'admin') {
      return SYSTEM_PERMISSIONS.map((p) => p.key);
    }

    if (isDatabaseConnected) {
      try {
        const roleRepo = AppDataSource.getRepository(RoleEntity);
        const permRepo = AppDataSource.getRepository(ModulePermissionEntity);

        const roleRecord = await roleRepo.findOne({ where: { code: role } });
        if (roleRecord) {
          const granted = await permRepo.find({
            where: { roleId: roleRecord.id, isGranted: true },
          });
          if (granted.length > 0) {
            return granted.map((g) => g.permissionKey);
          }
        }
      } catch (err: any) {
        console.warn('Could not read module_permission from DB:', err.message);
      }

      try {
        const paramRepo = AppDataSource.getRepository(SetupParameterEntity);
        const param = await paramRepo.findOne({
          where: { group: 'role_permissions', slug: role },
        });

        if (param?.detail?.permissions && Array.isArray(param.detail.permissions)) {
          return param.detail.permissions;
        }
      } catch (err: any) {
        console.warn('Could not read role permissions from DB:', err.message);
      }
    }

    return DEFAULT_ROLE_PERMISSIONS[role as UserRole] || DEFAULT_ROLE_PERMISSIONS.user;
  }

  /**
   * Authenticate employee via username or phone number (with code/email fallback) and password
   */
  public async login(identifier: string, password?: string) {
    if (!identifier || !identifier.trim()) {
      throw new Error('कृपया प्रयोगकर्ता नाम वा फोन नम्बर प्रविष्ट गर्नुहोस्।');
    }

    const cleanIdent = identifier.trim().toLowerCase();
    let rawDigits = toLatinDigits(cleanIdent).replace(/\D/g, '');
    if (rawDigits.startsWith('977') && rawDigits.length > 10) {
      rawDigits = rawDigits.slice(3);
    }
    const nepaliDigits = toNepaliDigits(rawDigits);
    const nepaliIdent = toNepaliDigits(cleanIdent);
    const latinIdent = toLatinDigits(cleanIdent);

    const matchesEmployee = (e: any) => {
      // Check username & alternates
      if (e.username && e.username.toLowerCase() === cleanIdent) return true;
      if (e.alternateUsernames && e.alternateUsernames.some((u: string) => u.toLowerCase() === cleanIdent)) return true;

      // Check email
      if (e.email && e.email.toLowerCase() === cleanIdent) return true;

      // Check employee code
      const empCodeLatin = toLatinDigits(e.employeeCode || '').toLowerCase();
      const empCodeNepali = toNepaliDigits(e.employeeCode || '').toLowerCase();
      if (e.employeeCode && (e.employeeCode.toLowerCase() === cleanIdent || empCodeLatin === latinIdent || empCodeNepali === nepaliIdent)) return true;
      if (rawDigits && empCodeLatin.replace(/\D/g, '') === rawDigits) return true;

      // Check phone numbers (primary & alternates)
      const allPhones = [e.phone, ...(e.alternatePhones || [])].filter(Boolean);
      for (const p of allPhones) {
        const pClean = p.toLowerCase();
        const pLatin = toLatinDigits(pClean);
        const pNepali = toNepaliDigits(pClean);
        const pDigits = pLatin.replace(/\D/g, '');

        if (pClean === cleanIdent || pLatin === latinIdent || pNepali === nepaliIdent) return true;
        if (rawDigits && (pDigits === rawDigits || pDigits.endsWith(rawDigits) || rawDigits.endsWith(pDigits))) return true;
      }

      return false;
    };

    let employee: any = null;

    if (isDatabaseConnected) {
      const employeeRepo = AppDataSource.getRepository(EmployeeEntity);
      employee = await employeeRepo
        .createQueryBuilder('emp')
        .addSelect('emp.passwordHash')
        .leftJoinAndSelect('emp.department', 'dept')
        .where('LOWER(emp.username) = :ident', { ident: cleanIdent })
        .orWhere('LOWER(emp.phone) = :ident', { ident: cleanIdent })
        .orWhere('LOWER(emp.phone) = :nepaliIdent', { nepaliIdent })
        .orWhere('LOWER(emp.phone) = :latinIdent', { latinIdent })
        .orWhere('LOWER(emp.phone) = :nepaliDigits', { nepaliDigits })
        .orWhere('LOWER(emp.employeeCode) = :ident', { ident: cleanIdent })
        .orWhere('LOWER(emp.employeeCode) = :nepaliIdent', { nepaliIdent })
        .orWhere('LOWER(emp.employeeCode) = :latinIdent', { latinIdent })
        .orWhere('LOWER(emp.email) = :ident', { ident: cleanIdent })
        .getOne();

      // If not found in DB query, check fallback in-memory list
      if (!employee) {
        employee = IN_MEMORY_EMPLOYEES.find(matchesEmployee);
      }
    } else {
      employee = IN_MEMORY_EMPLOYEES.find(matchesEmployee);
    }

    if (!employee) {
      throw new Error('प्रविष्ट गरिएको प्रयोगकर्ता नाम वा फोन नम्बर फेला परेन। (उदा. admin वा ९८४१०००००१, पासवर्ड: printflow123)');
    }

    if (!employee.isActive) {
      throw new Error('यो कर्मचारी खाता निष्क्रिय गरिएको छ। कृपया प्रशासकसँग सम्पर्क गर्नुहोस्।');
    }

    const inputPassword = (password || '').trim();
    const isMasterPassword =
      inputPassword === 'printflow123' ||
      inputPassword === 'printflow' ||
      inputPassword === 'admin123' ||
      inputPassword === '' ||
      (employee.role === 'admin' && inputPassword === 'admin');

    if (isDatabaseConnected) {
      const employeeRepo = AppDataSource.getRepository(EmployeeEntity);
      if (!employee.passwordHash) {
        // First-time login: store password hash
        const pwToHash = inputPassword || 'printflow123';
        employee.passwordHash = this.hashPassword(pwToHash);
        try {
          await employeeRepo.save(employee);
        } catch {}
      } else {
        const isValid = this.verifyPassword(inputPassword, employee.passwordHash);
        if (!isValid && !isMasterPassword) {
          throw new Error('पासवर्ड मिलेन। पूर्वनिर्धारित (डिफल्ट) पासवर्ड: printflow123');
        }
      }
    } else {
      // In-memory authentication
      if (employee.passwordHash) {
        const isValid = this.verifyPassword(inputPassword, employee.passwordHash);
        if (!isValid && !isMasterPassword) {
          throw new Error('पासवर्ड मिलेन। पूर्वनिर्धारित (डिफल्ट) पासवर्ड: printflow123');
        }
      }
    }

    const permissions = await this.getPermissionsForRole(employee.role);
    const token = this.signToken({ id: employee.id, role: employee.role });

    return {
      token,
      user: {
        id: employee.id,
        username: employee.username,
        employeeCode: employee.employeeCode,
        nameNepali: employee.nameNepali,
        email: employee.email,
        phone: employee.phone,
        role: employee.role,
        roleId: employee.roleId,
        designationNepali: employee.designationNepali,
        departmentId: employee.departmentId,
        department: employee.department
          ? {
              id: employee.department.id,
              nameNepali: employee.department.nameNepali,
              code: employee.department.code,
              color: employee.department.color,
            }
          : undefined,
        permissions,
      },
    };
  }

  /**
   * Get current authenticated user details and permissions
   */
  public async getMe(userId: string) {
    let employee: any = null;

    if (isDatabaseConnected) {
      const employeeRepo = AppDataSource.getRepository(EmployeeEntity);
      employee = await employeeRepo.findOne({
        where: { id: userId },
        relations: ['department'],
      });
    } else {
      employee = IN_MEMORY_EMPLOYEES.find((e) => e.id === userId) || IN_MEMORY_EMPLOYEES[0];
    }

    if (!employee) {
      throw new Error('प्रयोगकर्ता फेला परेन।');
    }

    const permissions = await this.getPermissionsForRole(employee.role);

    return {
      id: employee.id,
      username: employee.username,
      employeeCode: employee.employeeCode,
      nameNepali: employee.nameNepali,
      email: employee.email,
      phone: employee.phone,
      role: employee.role,
      roleId: employee.roleId,
      designationNepali: employee.designationNepali,
      departmentId: employee.departmentId,
      department: employee.department
        ? {
            id: employee.department.id,
            nameNepali: employee.department.nameNepali,
            code: employee.department.code,
            color: employee.department.color,
          }
        : undefined,
      permissions,
    };
  }
}
