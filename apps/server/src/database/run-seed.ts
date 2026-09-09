import { initDatabase } from './data-source';
import { seedDatabase } from './seed';

async function main() {
  const ok = await initDatabase();
  if (!ok) {
    console.error('Database initialization failed');
    process.exit(1);
  }
  await seedDatabase();
  process.exit(0);
}

main();
