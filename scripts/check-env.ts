import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import { env } from '@/env';
import * as fs from 'fs';
import * as path from 'path';

function checkEnvExample() {
  const envExamplePath = path.resolve(process.cwd(), '.env.example');
  if (!fs.existsSync(envExamplePath)) {
    throw new Error('.env.example file not found');
  }

  const envExampleContent = fs.readFileSync(envExamplePath, 'utf-8');
  const envVars = envExampleContent
    .split('\n')
    .filter((line) => line.trim() && !line.trim().startsWith('#'))
    .map((line) => line.split('=')[0].trim())
    .filter(Boolean);

  console.log('✓ .env.example found with', envVars.length, 'variables');
  return envVars;
}

function validateEnv() {
  try {
    const e = env;
    console.log('✓ Environment validation passed');
    console.log('  NODE_ENV:', e.NODE_ENV);
    console.log('  APP_URL:', e.APP_URL);
    console.log('  DB_DRIVER:', e.DB_DRIVER);
    console.log('  STORAGE_DRIVER:', e.STORAGE_DRIVER);
    console.log('  NOTIF_DRIVER:', e.NOTIF_DRIVER);
    return true;
  } catch (error) {
    console.error('✗ Environment validation failed:', error);
    throw error;
  }
}

function checkSecretsNotInClient() {
  const clientDirs = ['src/app', 'src/components'];
  const excludePatterns = ['src/app/api/', 'src/app/**/route.ts', 'src/app/**/route.tsx'];
  const secretPatterns = [
    'DATABASE_URL',
    'BETTER_AUTH_SECRET',
    'ENCRYPTION_KEY',
    'CRON_SECRET',
    'BLOB_READ_WRITE_TOKEN',
    'EMAIL_API_KEY',
    'WA_API_KEY',
  ];

  let violations = 0;

  for (const dir of clientDirs) {
    const fullPath = path.resolve(process.cwd(), dir);
    if (!fs.existsSync(fullPath)) continue;

    const files = fs.readdirSync(fullPath, { recursive: true });
    for (const file of files) {
      if (typeof file !== 'string') continue;
      if (!file.endsWith('.ts') && !file.endsWith('.tsx')) continue;

      // Skip server-side route handlers
      const filePath = path.join(fullPath, file);
      const relativePath = path.relative(process.cwd(), filePath);
      const shouldExclude = excludePatterns.some((pattern) => {
        if (pattern.endsWith('/')) {
          return relativePath.startsWith(pattern);
        }
        // Simple glob match for route.ts files
        const regex = new RegExp(
          '^' + pattern.replace(/\*\*/g, '.*').replace(/\*/g, '[^/]*') + '$'
        );
        return regex.test(relativePath);
      });

      if (shouldExclude) continue;

      const content = fs.readFileSync(filePath, 'utf-8');

      for (const pattern of secretPatterns) {
        if (content.includes(`process.env.${pattern}`) || content.includes(`env.${pattern}`)) {
          console.error(`✗ Secret ${pattern} accessed in client code: ${filePath}`);
          violations++;
        }
      }
    }
  }

  if (violations === 0) {
    console.log('✓ No secrets found in client code');
  } else {
    throw new Error(`Found ${violations} secret access violations in client code`);
  }
}

async function main() {
  console.log('🔍 Checking environment configuration...\n');

  checkEnvExample();
  validateEnv();
  checkSecretsNotInClient();

  console.log('\n✅ All environment checks passed!');
}

main().catch((err: Error) => {
  console.error('\n❌ Environment check failed:', err.message);
  process.exit(1);
});
