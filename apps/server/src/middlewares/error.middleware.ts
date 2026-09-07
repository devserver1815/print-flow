import { Request, Response, NextFunction } from 'express';
import { sendError } from '../modules/common/response.util';

export function errorMiddleware(
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) {
  console.error('❌ [Server Error]', err);

  const statusCode = err.status || err.statusCode || 500;
  const message = err.message || 'आन्तरिक सर्भर त्रुटि देखा पर्यो (Internal Server Error)';

  return sendError(res, message, statusCode, err);
}
