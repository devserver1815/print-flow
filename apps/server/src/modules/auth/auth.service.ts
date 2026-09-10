import crypto from 'crypto';
import { AppDataSource, isDatabaseConnected } from '../../database/data-source';
import { EmployeeEntity, UserRole } from '../payroll/employee.entity';
import { RoleEntity } from '../settings/role.entity';
import { ModulePermissionEntity } from '../settings/module-permission.entity';
import { OrderActivityEntity } from '../print-ops/order-activity.entity';

const PASSWORD_ITERATIONS = 210_000;
const TOKEN_TTL_MS = 1000 * 60 * 60 * 8;

const requireDatabase = () => {
  if (!isDatabaseConnected) throw new Error('Database connection is unavailable');
};

const tokenSecret = () => {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new Error('JWT_SECRET must be configured with at least 32 characters');
  return value;
};

export class AuthService {
  private async recordAuthenticationFailure(employee?: EmployeeEntity, reason = 'Invalid credentials'): Promise<void> {
    requireDatabase();
    await AppDataSource.transaction(async (manager) => {
      const repository = manager.getRepository(OrderActivityEntity);
      await repository.save(repository.create({
        orderId: null,
        actorUserId: employee?.id || null,
        actorName: employee?.nameNepali,
        activityType: 'auth_failed',
        message: `Authentication failed: ${reason}.`,
      }));
    });
  }

  public hashPassword(password: string): string {
    if (password.length < 10) throw new Error('Password must contain at least 10 characters');
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, PASSWORD_ITERATIONS, 64, 'sha512').toString('hex');
    return `pbkdf2$${PASSWORD_ITERATIONS}$${salt}$${hash}`;
  }

  public verifyPassword(password: string, storedHash: string): boolean {
    const [algorithm, iterations, salt, expected] = storedHash.split('$');
    if (algorithm !== 'pbkdf2' || !iterations || !salt || !expected) return false;
    const actual = crypto.pbkdf2Sync(password, salt, Number(iterations), 64, 'sha512').toString('hex');
    return actual.length === expected.length && crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
  }

  public signToken(payload: { id: string; role: string }): string {
    const body = Buffer.from(JSON.stringify({ ...payload, iat: Date.now(), exp: Date.now() + TOKEN_TTL_MS })).toString('base64url');
    const signature = crypto.createHmac('sha256', tokenSecret()).update(body).digest('base64url');
    return `${body}.${signature}`;
  }

  public verifyToken(token: string): { id: string; role: string } | null {
    try {
      const [body, signature] = token.split('.');
      if (!body || !signature) return null;
      const expected = crypto.createHmac('sha256', tokenSecret()).update(body).digest('base64url');
      if (expected.length !== signature.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null;
      const value = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
      return value.exp > Date.now() && typeof value.id === 'string' && typeof value.role === 'string' ? { id: value.id, role: value.role } : null;
    } catch { return null; }
  }

  public async getPermissionsForRole(role: UserRole | string): Promise<string[]> {
    requireDatabase();
    const roleRecord = await AppDataSource.getRepository(RoleEntity).findOne({ where: { code: role, isActive: true } });
    if (!roleRecord) return [];
    const permissions = await AppDataSource.getRepository(ModulePermissionEntity).find({ where: { roleId: roleRecord.id, isGranted: true } });
    return permissions.map((permission) => permission.permissionKey);
  }

  public async login(identifier: string, password: string) {
    requireDatabase();
    const value = identifier?.trim().toLowerCase();
    if (!value || !password) {
      await this.recordAuthenticationFailure(undefined, 'missing credentials');
      throw new Error('Username or email and password are required');
    }
    const employee = await AppDataSource.getRepository(EmployeeEntity).createQueryBuilder('employee')
      .addSelect('employee.passwordHash')
      .leftJoinAndSelect('employee.department', 'department')
      .leftJoinAndSelect('employee.roleRecord', 'roleRecord')
      .where('LOWER(employee.username) = :value', { value })
      .orWhere('LOWER(employee.email) = :value', { value })
      .orWhere('LOWER(employee.employeeCode) = :value', { value })
      .orWhere('employee.phone = :identifier', { identifier: identifier.trim() })
      .getOne();
    if (!employee || !employee.isActive) {
      await this.recordAuthenticationFailure(employee || undefined, employee ? 'inactive employee' : 'unknown account');
      throw new Error('Invalid credentials');
    }
    if (!employee.roleRecord?.isActive) {
      await this.recordAuthenticationFailure(employee, 'inactive database role');
      throw new Error('This employee has no active database role');
    }
    if (!employee.passwordHash || !this.verifyPassword(password, employee.passwordHash)) {
      await this.recordAuthenticationFailure(employee, 'invalid password');
      throw new Error('Invalid credentials');
    }
    const permissions = await this.getPermissionsForRole(employee.roleRecord.code);
    return { token: this.signToken({ id: employee.id, role: employee.roleRecord.code }), user: this.toSession(employee, permissions) };
  }

  public async getMe(userId: string) {
    requireDatabase();
    const employee = await AppDataSource.getRepository(EmployeeEntity).findOne({ where: { id: userId, isActive: true }, relations: ['department', 'roleRecord'] });
    if (!employee || !employee.roleRecord?.isActive) throw new Error('Authenticated account is unavailable');
    return this.toSession(employee, await this.getPermissionsForRole(employee.roleRecord.code));
  }

  public async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    requireDatabase();
    if (!currentPassword || !newPassword) throw new Error('Current and new passwords are required');
    const repo = AppDataSource.getRepository(EmployeeEntity);
    const employee = await repo.createQueryBuilder('employee').addSelect('employee.passwordHash').where('employee.id = :id', { id: userId }).getOne();
    if (!employee || !employee.passwordHash || !this.verifyPassword(currentPassword, employee.passwordHash)) throw new Error('Current password is invalid');
    employee.passwordHash = this.hashPassword(newPassword);
    await repo.save(employee);
  }

  private toSession(employee: EmployeeEntity, permissions: string[]) {
    return {
      id: employee.id, username: employee.username, employeeCode: employee.employeeCode,
      nameNepali: employee.nameNepali, email: employee.email, phone: employee.phone,
      role: employee.roleRecord!.code, roleId: employee.roleRecord!.id,
      designationNepali: employee.designationNepali, departmentId: employee.departmentId,
      department: employee.department ? { id: employee.department.id, nameNepali: employee.department.nameNepali, code: employee.department.code } : undefined,
      permissions,
    };
  }
}
