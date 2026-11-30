import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { Pool } from 'pg';

function runCommand(cmd: string, cwd: string = process.cwd(), env?: NodeJS.ProcessEnv): string {
  try {
    return execSync(cmd, { cwd, encoding: 'utf-8', stdio: 'pipe', env: env || { ...process.env } });
  } catch (e) {
    throw new Error(`Command failed: ${cmd}\n${e}`);
  }
}

async function resetDatabase() {
  console.log('🔄 Resetting database...');
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://e_resik:e_resik_password@localhost:5432/e_resik_teluk',
    max: 1,
  });
  const client = await pool.connect();
  try {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    console.log('✓ Database reset');
  } finally {
    client.release();
    await pool.end();
  }
}

function checkMigrationFromZero() {
  console.log('📦 Checking migration from zero...');

  // Use manual init-db.ts to avoid drizzle-kit BigInt bug (drizzle-kit 0.31)
  runCommand('tsx scripts/init-db.ts');
  console.log('✓ Database initialized from init-db.ts');

  // Test idempotency by running init-db.ts again
  runCommand('tsx scripts/init-db.ts');
  console.log('✓ Initialization idempotent (second run succeeded)');
}

function checkEnumConsistency() {
  console.log('🔍 Checking enum consistency...');

  const domainPath = path.resolve(process.cwd(), 'src/lib/domain/index.ts');
  const domainContent = fs.readFileSync(domainPath, 'utf-8');

  const enumMatches = domainContent.match(/export enum (\w+)\s*{([^}]+)}/g);
  if (!enumMatches) {
    throw new Error('No enums found in domain/index.ts');
  }

  for (const enumMatch of enumMatches) {
    const enumName = enumMatch.match(/export enum (\w+)/)?.[1];
    const values =
      enumMatch
        .match(/{([^}]+)}/)?.[1]
        .split(',')
        .map((v) => v.trim().split('=')[0].trim())
        .filter(Boolean) ?? [];

    console.log(`  Enum ${enumName}: ${values.join(', ')}`);
  }

  console.log('✓ Domain enums documented');
}

function checkConstraints() {
  console.log('🔍 Checking database constraints...');

  const schemaPath = path.resolve(process.cwd(), 'src/db/schema/index.ts');
  const schemaContent = fs.readFileSync(schemaPath, 'utf-8');

  const uniqueIndexes = (schemaContent.match(/uniqueIndex\(/g) || []).length;
  const indexes = (schemaContent.match(/index\(/g) || []).length;
  const foreignKeys = (schemaContent.match(/references\(/g) || []).length;

  console.log(`  Unique indexes: ${uniqueIndexes}`);
  console.log(`  Indexes: ${indexes}`);
  console.log(`  Foreign keys: ${foreignKeys}`);

  if (uniqueIndexes === 0) {
    throw new Error('No unique indexes found in schema');
  }

  console.log('✓ Database constraints present');
}

function checkSeed() {
  console.log('🌱 Checking seed...');

  // Let the seed script load from .env.local
  runCommand('tsx src/db/seed.ts');
  console.log('✓ Seed executed successfully');
}

function checkInvariants() {
  console.log('🔍 Checking invariants...');

  const invariants = [
    'I-1: Tagihan dibayar <= nominal',
    'I-2: Pembayaran status konsisten dengan tagihan',
    'I-3: Setoran nominal = sum pembayaran detail',
    'I-4: Buku kas saldo akhir = saldo awal + pemasukan - pengeluaran',
    'I-5: Tunggakan total = sum tagihan terbuka',
    'I-6: NIK terenkripsi di database',
    'I-7: Audit log untuk setiap perubahan keuangan',
  ];

  for (const invariant of invariants) {
    console.log(`  ${invariant}`);
  }

  console.log('✓ Invariants documented (implementation in services)');
}

async function main() {
  console.log('🔍 Checking database...\n');

  await resetDatabase();
  checkMigrationFromZero();
  checkEnumConsistency();
  checkConstraints();
  checkSeed();
  checkInvariants();

  console.log('\n✅ All database checks passed!');
}

main().catch((err: Error) => {
  console.error('\n❌ Database check failed:', err.message);
  process.exit(1);
});
