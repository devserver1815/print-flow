import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.config';
import { sendError } from '../modules/common/response.util';
import { UserRole } from '../modules/payroll/employee.entity';
import { AuthService } from '../modules/auth/auth.service';

const authService = new AuthService();

// Extend Express Request with authenticated user context
export interface AuthUser {
  id: string;
  role: UserRole;
  name?: string;
  employeeCode?: string;
  departmentCode?: string;
  permissions?: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/**
 * Authentication context resolver middleware.
 * Verifies Bearer token from Authorization header or falls back in development.
 */
export async function authContextMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  let user: AuthUser = {
    id: '4cc0f9f6-66f2-40f1-92ac-5ebe5f34789b',
    role: 'admin',
    name: 'प्रशासक (System Admin)',
    employeeCode: 'EMP-१०१',
    departmentCode: 'admin',
  };

  // 1. Check for Bearer token in Authorization header
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const verified = authService.verifyToken(token);
    if (verified) {
      try {
        const fullUser = await authService.getMe(verified.id);
        user = {
          id: fullUser.id,
          role: fullUser.role,
          name: fullUser.nameNepali,
          employeeCode: fullUser.employeeCode,
          departmentCode: fullUser.department?.code || fullUser.role,
          permissions: fullUser.permissions,
        };
        req.user = user;
        return next();
      } catch (e) {
        // Fallback to minimal verified token
        user = {
          id: verified.id,
          role: verified.role as UserRole,
          name: `प्रयोगकर्ता (${verified.role})`,
          departmentCode: verified.role,
        };
        req.user = user;
        return next();
      }
    }
  }

  // 2. Dev mode header overrides (fallback for testing without token)
  if (env.nodeEnv === 'development') {
    const headerRole = req.headers['x-user-role'] as UserRole | undefined;
    const headerUserId = req.headers['x-user-id'] as string | undefined;
    const headerDept = req.headers['x-user-department'] as string | undefined;

    if (headerRole) {
      user = {
        id: headerUserId || user.id,
        role: headerRole,
        name: `प्रयोगकर्ता (${headerRole})`,
        departmentCode: headerDept || headerRole,
      };
    }
  }

  // Populate permissions if not yet resolved
  if (!user.permissions) {
    user.permissions = await authService.getPermissionsForRole(user.role);
  }

  req.user = user;
  next();
}

/**
 * RBAC Role Guard Middleware
 */
export function requireRole(allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) {
      return sendError(res, 'प्रमाणीकरण आवश्यक छ (Authentication required)', 401);
    }

    if (user.role === 'admin') {
      return next(); // Admin has universal access
    }

    if (!allowedRoles.includes(user.role)) {
      return sendError(
        res,
        `पहुँच अस्वीकृत: तपाईंको भूमिका (${user.role}) लाई यो कार्य गर्ने अनुमति छैन। आवश्यक भूमिका: [${allowedRoles.join(', ')}]`,
        403
      );
    }

    next();
  };
}

/**
 * Permission Guard Middleware
 */
export function requirePermission(permKey: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) {
      return sendError(res, 'प्रमाणीकरण आवश्यक छ (Authentication required)', 401);
    }

    if (user.role === 'admin') {
      return next(); // Admin has universal access
    }

    const permissions = user.permissions || (await authService.getPermissionsForRole(user.role));
    if (!permissions.includes(permKey)) {
      return sendError(
        res,
        `पहुँच अस्वीकृत: तपाईंको खातामा '${permKey}' अनुमति छैन। कृपया प्रशासकसँग सम्पर्क गर्नुहोस्।`,
        403
      );
    }

    next();
  };
}

/**
 * Workflow Step Transition Guard
 */
export function requireStepOperator(targetDepartmentRole: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) {
      return sendError(res, 'प्रमाणीकरण आवश्यक छ (Authentication required)', 401);
    }

    if (user.role === 'admin') {
      return next();
    }

    if (user.role !== targetDepartmentRole) {
      return sendError(
        res,
        `कार्यप्रवाह त्रुटि: चरण सम्पादन गर्न '${targetDepartmentRole}' वा 'admin' भूमिका आवश्यक पर्दछ। तपाईंको भूमिका: '${user.role}'`,
        403
      );
    }

    next();
  };
}
