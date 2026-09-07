import 'reflect-metadata';
import express, { Request, Response } from 'express';
import cors from 'cors';
import { env } from './config/env.config';
import { initDatabase, isDatabaseConnected } from './database/data-source';
import { loggingMiddleware } from './middlewares/logging.middleware';
import { errorMiddleware } from './middlewares/error.middleware';
import { staticFileMiddleware, spaFallbackMiddleware } from './middlewares/static.middleware';
import { authContextMiddleware } from './middlewares/auth.middleware';
import { printOpsRouter } from './modules/print-ops/print-ops.router';
import { authRouter } from './modules/auth/auth.router';
import { settingsRouter } from './modules/settings/settings.router';
import { accountingRouter } from './modules/accounting/accounting.router';
import { sendSuccess } from './modules/common/response.util';

export async function bootstrap() {
  const app = express();

  // Basic security & parsing middlewares
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(loggingMiddleware);

  // Authentication & RBAC context middleware (Refinement 4: dev header override)
  app.use(authContextMiddleware);

  // Initialize Database (runs migrations & master seeding)
  await initDatabase();

  // -------------------------------------------------------------
  // REST API Endpoints (/api/v1/*)
  // -------------------------------------------------------------
  const apiRouter = express.Router();

  // Health check endpoint
  apiRouter.get('/health', (req: Request, res: Response) => {
    return sendSuccess(res, {
      status: 'स्वस्थ (Healthy)',
      application: 'प्रिन्टफ्लो (PrintFlow) - छापाखाना व्यवस्थापन',
      version: '१.०.०',
      database: isDatabaseConnected
        ? 'सक्रिय (PostgreSQL 16 Connected)'
        : 'सञ्चालनमा (In-Memory Fallback Active)',
      activeUser: req.user
        ? { id: req.user.id, role: req.user.role, name: req.user.name }
        : null,
      timestamp: new Date().toISOString(),
    });
  });

  // Domain modules mount points
  apiRouter.use('/auth', authRouter);
  apiRouter.use('/settings', settingsRouter);
  apiRouter.use('/setup', settingsRouter);
  apiRouter.use('/print-ops', printOpsRouter);
  apiRouter.use('/accounting', accountingRouter);

  // Mount API Router to /api/v1
  app.use('/api/v1', apiRouter);

  // -------------------------------------------------------------
  // Static SPA Hosting & Wildcard Routing
  // -------------------------------------------------------------
  // 1. Serve static files (JS, CSS, images, etc.) from public_html
  app.use(staticFileMiddleware);

  // 2. Client-side routing fallback: any non-API GET request loads public_html/index.html
  app.get('*', spaFallbackMiddleware);

  // Error handling middleware
  app.use(errorMiddleware);

  // Start HTTP server
  const server = app.listen(env.port, () => {
    console.log(`
================================================================
  🖨️  प्रिन्टफ्लो (PrintFlow) - ब्याकइन्ड सर्भर सफलतापूर्वक सुरु भयो
================================================================
  🚀 सर्भर URL:         http://localhost:${env.port}
  📡 API रुट:           http://localhost:${env.port}/api/v1
  📁 वेब रुट (SPA):     ${env.staticDir}
  🗄️  डाटाबेस स्थिति:     ${isDatabaseConnected ? 'PostgreSQL 16 सक्रिय' : 'लचिलो मेमोरी मोड (In-Memory Mode)'}
================================================================
    `);
  });

  return { app, server };
}

// Automatically start if executed directly
if (require.main === module) {
  bootstrap().catch((err) => {
    console.error('❌ Server startup failed:', err);
    process.exit(1);
  });
}
