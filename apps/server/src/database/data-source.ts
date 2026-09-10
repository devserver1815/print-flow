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

    // Schema integrity is mandatory: never serve against a partially migrated database.
    console.log('🔄 [Database] Checking and executing pending migrations...');
    const migrations = await AppDataSource.runMigrations();
    if (migrations.length > 0) {
      console.log(`✅ [Database] Executed ${migrations.length} migration(s):`, migrations.map((m) => m.name));
    } else {
      console.log('✅ [Database] All migrations are up to date.');
    }

    await seedDatabase();

    return true;
  } catch (error: any) {
    isDatabaseConnected = false;
    console.error(`❌ [Database] PostgreSQL initialization failed: ${error.message}`);
    throw error;
  }
}
