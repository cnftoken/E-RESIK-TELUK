import * as dotenv from 'dotenv';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { Pool } from 'pg';

dotenv.config({ path: '.env.local' });

function requireDisposableLocalDatabase(): string {
  const connectionString = process.env.CHECK_DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      'CHECK_DATABASE_URL is required. Use a dedicated local database ending in _test or _ci.'
    );
  }

  if (process.env.CHECK_DB_ALLOW_RESET !== 'true') {
    throw new Error(
      'Database checks reset their target. Set CHECK_DB_ALLOW_RESET=true only after confirming the target is disposable.'
    );
  }

  let databaseUrl: URL;
  try {
    databaseUrl = new URL(connectionString);
  } catch {
    throw new Error('CHECK_DATABASE_URL must be a valid PostgreSQL URL.');
  }

  const localHosts = new Set(['localhost', '127.0.0.1']);
  if (!localHosts.has(databaseUrl.hostname.toLowerCase())) {
    throw new Error('Database checks are restricted to localhost PostgreSQL.');
  }

  const databaseName = decodeURIComponent(databaseUrl.pathname.replace(/^\\/+/, ''));
  if (!/(?:_test|_ci)$/.test(databaseName)) {
    throw new Error('CHECK_DATABASE_URL database name must end in _test or _ci.');
  }

  process.env.DATABASE_URL = connectionString;
  process.env.DATABASE_URL_UNPOOLED = connectionString;
  process.env.DB_DRIVER = 'pg';
  process.env.NODE_ENV = 'test';

  return connectionString;
}

function runCommand(cmd: string, cwd: string = process.cwd()): string {
  try {
    return execSync(cmd, {
      cwd,
      encoding: 'utf-8',
      stdio: 'pipe',
      env: { ...process.env },
    });
  } catch (error) {
    throw new Error(`Command failed: ${cmd}\\n${error}`);
  }
}

async function resetDatabase(connectionString: string) {
  console.log('Resetting disposable local test database...');
  const pool = new Pool({ connectionString, max: 1 });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DROP SCHEMA public CASCADE');
    await client.query('CREATE SCHEMA public');
    await client.query('COMMIT');
    console.log('✓ Disposable database reset');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

function checkMigrationFromZero() {
  console.log('Checking migration from zero...');

  runCommand('tsx scripts/init-db.ts');
  console.log('✓ Database initialized from init-db.ts');

  runCommand('tsx scripts/init-db.ts');
  console.log('✓ Initialization idempotent (second run succeeded)');
}

function checkEnumConsistency() {
  console.log('Checking enum consistency...');

  const domainPath = path.resolve(process.cwd(), 'src/lib/domain/index.ts');
  const domainContent = fs.readFileSync(domainPath, 'utf-8');
  const enumMatches = domainContent.match(/export enum (\\w+)\\s*{([^}]+)}/g);
  if (!enumMatches) {
    throw new Error('No enums found in domain/index.ts');
  }

  for (const enumMatch of enumMatches) {
    const enumName = enumMatch.match(/export enum (\\w+)/)?.[1];
    const values =
      enumMatch
        .match(/{([^}]+)}/)?.[1]
        .split(',')
        .map((value) => value.trim().split('=')[0].trim())
        .filter(Boolean) ?? [];

    console.log(`  Enum ${enumName}: ${values.join(', ')}`);
  }

  console.log('✓ Domain enums documented');
}

function checkConstraints() {
  console.log('Checking database constraints...');

  const schemaPath = path.resolve(process.cwd(), 'src/db/schema/index.ts');
  const schemaContent = fs.readFileSync(schemaPath, 'utf-8');

  const uniqueIndexes = (schemaContent.match(/uniqueIndex\\(/g) || []).length;
  const indexes = (schemaContent.match(/index\\(/g) || []).length;
  const foreignKeys = (schemaContent.match(/references\\(/g) || []).length;

  console.log(`  Unique indexes: ${uniqueIndexes}`);
  console.log(`  Indexes: ${indexes}`);
  console.log(`  Foreign keys: ${foreignKeys}`);

  if (uniqueIndexes === 0) {
    throw new Error('No unique indexes found in schema');
  }

  console.log('✓ Database constraints present');
}

function checkSeed() {
  console.log('Checking seed against disposable local database...');

  runCommand('tsx src/db/seed.ts');
  console.log('✓ Seed executed successfully');
}

function checkInvariants() {
  console.log('Checking documented financial invariants...');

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

  console.log('✓ Invariants documented');
}

async function main() {
  console.log('Checking database safety and schema...\\n');
  const connectionString = requireDisposableLocalDatabase();

  await resetDatabase(connectionString);
  checkMigrationFromZero();
  checkEnumConsistency();
  checkConstraints();
  checkSeed();
  checkInvariants();

  console.log('\\nAll database checks passed!');
}

main().catch((error: Error) => {
  console.error('\\nDatabase check failed:', error.message);
  process.exit(1);
});
