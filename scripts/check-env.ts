import * as fs from 'node:fs';
import * as path from 'node:path';

import * as dotenv from 'dotenv';

import { env, envShape } from '@/env';

dotenv.config({ path: '.env.local' });
dotenv.config();

function readExampleKeys(): Set<string> {
  const envExamplePath = path.resolve(process.cwd(), '.env.example');
  if (!fs.existsSync(envExamplePath)) {
    throw new Error('.env.example file not found');
  }

  const keys = fs
    .readFileSync(envExamplePath, 'utf-8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .map((line) => line.split('=')[0].trim())
    .filter(Boolean);

  const duplicates = keys.filter((key, index) => keys.indexOf(key) !== index);
  if (duplicates.length > 0) {
    throw new Error(
      `.env.example contains duplicate keys: ${[...new Set(duplicates)].join(', ')}`
    );
  }

  return new Set(keys);
}

function checkEnvironmentContract(): void {
  const schemaKeys = new Set(Object.keys(envShape.shape));
  const exampleKeys = readExampleKeys();
  const missingFromExample = [...schemaKeys].filter((key) => !exampleKeys.has(key));
  const unknownInExample = [...exampleKeys].filter((key) => !schemaKeys.has(key));

  if (missingFromExample.length > 0 || unknownInExample.length > 0) {
    const details = [
      missingFromExample.length > 0
        ? `Missing from .env.example: ${missingFromExample.join(', ')}`
        : '',
      unknownInExample.length > 0
        ? `Not defined by src/env.ts: ${unknownInExample.join(', ')}`
        : '',
    ].filter(Boolean);
    throw new Error(details.join('\n'));
  }

  console.log(`✓ Environment contract synchronized (${schemaKeys.size} variables)`);
}

function validateEnvironment(): void {
  const parsed = env;
  console.log('✓ Environment validation passed');
  console.log('  NODE_ENV:', parsed.NODE_ENV);
  console.log('  NEXT_PUBLIC_APP_URL:', parsed.NEXT_PUBLIC_APP_URL);
  console.log('  DB_DRIVER:', parsed.DB_DRIVER);
  console.log('  STORAGE_DRIVER:', parsed.STORAGE_DRIVER);
  console.log('  NOTIF_DRIVER:', parsed.NOTIF_DRIVER);
}

function checkSecretsNotInClient(): void {
  const clientDirs = ['src/app', 'src/components'];
  const secretPatterns = [
    'DATABASE_URL',
    'DATABASE_URL_UNPOOLED',
    'BETTER_AUTH_SECRET',
    'ENCRYPTION_KEY',
    'CRON_SECRET',
    'BLOB_READ_WRITE_TOKEN',
    'EMAIL_API_KEY',
    'WA_API_KEY',
  ];

  const violations: string[] = [];

  for (const directory of clientDirs) {
    const root = path.resolve(process.cwd(), directory);
    if (!fs.existsSync(root)) continue;

    const pending = [root];
    while (pending.length > 0) {
      const current = pending.pop();
      if (!current) continue;

      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const fullPath = path.join(current, entry.name);
        if (entry.isDirectory()) {
          pending.push(fullPath);
          continue;
        }
        if (!entry.isFile() || !/\.tsx?$/.test(entry.name)) continue;

        const content = fs.readFileSync(fullPath, 'utf-8');
        const isClientModule = /^\s*['"]use client['"];?/m.test(content);
        if (!isClientModule) continue;

        if (/from\s+['"]@\/env['"]/.test(content)) {
          violations.push(
            `${path.relative(process.cwd(), fullPath)}: imports server environment module`
          );
        }
        for (const secret of secretPatterns) {
          if (
            content.includes(`process.env.${secret}`) ||
            content.includes(`env.${secret}`)
          ) {
            violations.push(`${path.relative(process.cwd(), fullPath)}: ${secret}`);
          }
        }
      }
    }
  }

  if (violations.length > 0) {
    throw new Error(
      `Secret environment access found in application source:\n${violations.join('\n')}`
    );
  }

  console.log('✓ No direct secret access found in UI source');
}

function main(): void {
  console.log('Checking environment configuration...\n');
  checkEnvironmentContract();
  validateEnvironment();
  checkSecretsNotInClient();
  console.log('\nEnvironment checks passed.');
}

try {
  main();
} catch (error) {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error(`Environment check failed: ${message}`);
  process.exitCode = 1;
}
