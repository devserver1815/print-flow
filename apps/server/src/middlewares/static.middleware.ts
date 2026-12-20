import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { env } from '../config/env.config';

/**
 * Serves static frontend assets compiled from apps/web into public_html
 */
export const staticFileMiddleware = express.static(env.staticDir, {
  maxAge: env.isProduction ? '1d' : 0,
  index: 'index.html',
  setHeaders(res, filePath) {
    const fileName = path.basename(filePath);
    if (fileName === 'sw.js' || fileName === 'manifest.webmanifest') {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
  },
});

/**
 * Wildcard fallback (/*) to index.html for client-side routing (React Router)
 * strictly ignoring any /api/* mount points.
 */
export function spaFallbackMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  // Only handle GET and HEAD requests for SPA navigation
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next();
  }

  // Never intercept API requests
  if (req.path.startsWith('/api')) {
    return res.status(404).json({
      success: false,
      message: `API मार्ग फेला परेन (API route not found: ${req.originalUrl})`,
      timestamp: new Date().toISOString(),
    });
  }

  const indexPath = path.join(env.staticDir, 'index.html');

  if (fs.existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }

  return res.status(200).send(`
    <!doctype html>
    <html lang="ne">
      <head>
        <meta charset="UTF-8" />
        <title>प्रिन्टफ्लो | PrintFlow</title>
      </head>
      <body style="font-family: sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #0f172a; color: #f8fafc;">
        <div style="text-align: center;">
          <h2>प्रिन्टफ्लो (PrintFlow)</h2>
          <p>फ्रन्टइन्ड निर्माण सम्पन्न भएको छैन। कृपया पहिले <code>npm run build:web</code> चलाउनुहोस्।</p>
        </div>
      </body>
    </html>
  `);
}
