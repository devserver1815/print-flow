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
  // 1. Check for Bearer token in Authorization header
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const verified = authService.verifyToken(token);
    if (verified) {
      try {
        const fullUser = await authService.getMe(verified.id);
        const user: AuthUser = {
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
        const user: AuthUser = {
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

  // Requests without a verified token remain anonymous. Protected routers use
  // requireAuthentication below; public tracking is mounted before this middleware.
  next();
}

/** Require a verified bearer token for internal application APIs. */
export function requireAuthentication(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return sendError(res, 'प्रमाणीकरण आवश्यक छ (Authentication required)', 401);
  }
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
