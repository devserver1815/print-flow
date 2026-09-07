import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { dataSourceOptions } from '../config/database.config';
import { seedDatabase } from './seed';

export const AppDataSource = new DataSource(dataSourceOptions);

export let isDatabaseConnected = false;

export async function initDatabase(): Promise<boolean> {
  try {
    await AppDataSource.initialize();
    isDatabaseConnected = true;
    console.log('✅ [Database] PostgreSQL connected successfully (UTF-8 Devanagari enabled)');

    // Execute pending TypeORM migrations
    try {
      console.log('🔄 [Database] Checking and executing pending migrations...');
      const migrations = await AppDataSource.runMigrations();
      if (migrations.length > 0) {
        console.log(`✅ [Database] Executed ${migrations.length} migration(s):`, migrations.map((m) => m.name));
      } else {
        console.log('✅ [Database] All migrations are up to date.');
      }
    } catch (migErr: any) {
      console.error('⚠️ [Database Migration Warning]', migErr.message);
    }

    // Seed master enterprise data (departments, employees, units, machines, order types, accounts)
    try {
      await seedDatabase();
    } catch (seedErr: any) {
      console.error('⚠️ [Database Seeding Warning]', seedErr.message);
    }

    return true;
  } catch (error: any) {
    isDatabaseConnected = false;
    console.warn(
      `⚠️  [Database Notice] PostgreSQL not reachable (${error.message}). Continuing with resilient in-memory domain storage.`
    );
    return false;
  }
}
