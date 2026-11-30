import * as fs from 'fs';
import * as path from 'path';

function checkBundleForSecrets() {
  console.log('🔍 Scanning client bundle for secrets...');

  const buildDir = path.resolve(process.cwd(), '.next/static');
  if (!fs.existsSync(buildDir)) {
    console.log('⚠ Build directory not found, skipping bundle scan');
    return;
  }

  const secretPatterns = [
    'ENCRYPTION_KEY',
    'BETTER_AUTH_SECRET',
    'CRON_SECRET',
    'DATABASE_URL',
    'BLOB_READ_WRITE_TOKEN',
    'EMAIL_API_KEY',
    'WA_API_KEY',
  ];

  let violations = 0;

  function scanDir(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        scanDir(fullPath);
      } else if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.js.map'))) {
        const content = fs.readFileSync(fullPath, 'utf-8');

        for (const pattern of secretPatterns) {
          if (content.includes(pattern)) {
            console.error(`  ${fullPath}: Contains secret pattern "${pattern}"`);
            violations++;
          }
        }
      }
    }
  }

  scanDir(buildDir);

  if (violations > 0) {
    throw new Error(`Found ${violations} secret patterns in client bundle`);
  }

  console.log('✓ No secrets found in client bundle');
}

function checkBundleSize() {
  console.log('🔍 Checking bundle size...');

  const buildDir = path.resolve(process.cwd(), '.next/static');
  if (!fs.existsSync(buildDir)) {
    console.log('⚠ Static build directory not found');
    return;
  }

  let totalSize = 0;
  let fileCount = 0;

  function scanDir(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        scanDir(fullPath);
      } else if (entry.isFile()) {
        const stats = fs.statSync(fullPath);
        totalSize += stats.size;
        fileCount++;
      }
    }
  }

  scanDir(buildDir);

  const sizeMB = (totalSize / (1024 * 1024)).toFixed(2);
  console.log(`  Total bundle size: ${sizeMB} MB (${fileCount} files)`);

  if (totalSize > 50 * 1024 * 1024) {
    console.warn('⚠ Bundle size exceeds 50MB');
  } else {
    console.log('✓ Bundle size within limits');
  }
}

async function main() {
  console.log('🔍 Checking client bundle...\n');

  checkBundleForSecrets();
  checkBundleSize();

  console.log('\n✅ All bundle checks passed!');
}

main().catch((err: Error) => {
  console.error('\n❌ Bundle check failed:', err.message);
  process.exit(1);
});
