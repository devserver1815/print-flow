import { Response } from 'express';

export interface ApiResponseEnvelope<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: any;
  timestamp: string;
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  message = 'सफलतापूर्वक सम्पन्न भयो',
  statusCode = 200
): Response {
  const envelope: ApiResponseEnvelope<T> = {
    success: true,
    data,
    message,
    timestamp: new Date().toISOString(),
  };
  return res.status(statusCode).json(envelope);
}

export function sendError(
  res: Response,
  message = 'त्रुटि देखा पर्यो',
  statusCode = 500,
  error?: any
): Response {
  const envelope: ApiResponseEnvelope = {
    success: false,
    message,
    error: error ? (error.message || error) : undefined,
    timestamp: new Date().toISOString(),
  };
  return res.status(statusCode).json(envelope);
}
