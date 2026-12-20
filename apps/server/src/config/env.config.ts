import dotenv from 'dotenv';
import path from 'path';

// Development runs from apps/server; cPanel runs the compiled application from
// the release root. Load either location, but never replace a non-empty value
// configured by the hosting environment.
const envFiles = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../../.env'),
];
for (const envFile of envFiles) {
  const parsed = dotenv.config({ path: envFile }).parsed;
  if (!parsed) continue;
  for (const [key, value] of Object.entries(parsed)) {
    if (!process.env[key]?.trim()) process.env[key] = value.trim();
  }
}

// Hosting panels sometimes preserve a blank environment variable. Treat it as
// absent so the configured .env value above can be used.
if (process.env.JWT_SECRET) process.env.JWT_SECRET = process.env.JWT_SECRET.trim();

export const env = {
  port: parseInt(process.env.PORT || '5050', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  staticDir: process.env.STATIC_DIR
    ? path.resolve(__dirname, '../../', process.env.STATIC_DIR)
    : path.resolve(__dirname, '../../public_html'),
  uploadsDir: process.env.UPLOADS_DIR
    ? path.resolve(__dirname, '../../', process.env.UPLOADS_DIR)
    : path.resolve(__dirname, '../../uploads'),

  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'printflow_db',
    ssl: process.env.DB_SSL === 'true',
    synchronize: process.env.DB_SYNCHRONIZE !== 'false',
    logging: process.env.DB_LOGGING === 'true',
  },

  webPush: {
    enabled: process.env.WEB_PUSH_ENABLED !== 'false',
    publicKey: (process.env.VAPID_PUBLIC_KEY || '').trim(),
    privateKey: (process.env.VAPID_PRIVATE_KEY || '').trim(),
    subject: (process.env.VAPID_SUBJECT || 'mailto:admin@topnepal.net').trim(),
  },

  notifications: {
    cleanupEnabled: process.env.NOTIFICATION_CLEANUP_ENABLED !== 'false',
    readRetentionDays: Math.max(1, parseInt(process.env.NOTIFICATION_READ_RETENTION_DAYS || '7', 10) || 7),
    cleanupIntervalHours: Math.max(1, parseInt(process.env.NOTIFICATION_CLEANUP_INTERVAL_HOURS || '24', 10) || 24),
  },
};
