/**
 * Production intentionally has no fixture seeding. Master data, staff,
 * roles, permissions, accounts, and operational records are created through
 * the authenticated application or a controlled database migration.
 */
export async function seedDatabase(): Promise<void> {
  console.log('Production mode: fixture seeding is disabled.');
}
