import * as fs from 'fs';
import * as path from 'path';

import * as domain from '../src/lib/domain';
import { STATUS_LABELS } from '../src/lib/domain/labels';

function checkNoTodo() {
  console.log('🔍 Checking for TODO/FIXME/XXX/HACK/WIP/later comment markers...');

  const excludeDirs = [
    'node_modules',
    '.next',
    'out',
    'drizzle',
    'coverage',
    'playwright-report',
    'test-results',
    '.git',
  ];
  const excludedExtensions = ['.md', '.json', '.lock'];

  let violations = 0;

  function walkDir(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        if (!excludeDirs.includes(entry.name)) {
          walkDir(fullPath);
        }
      } else if (entry.isFile()) {
        const relativePath = path.relative(process.cwd(), fullPath);
        if (relativePath === 'scripts/check-consistency.ts') continue;
        if (excludedExtensions.some((ext) => entry.name.endsWith(ext))) continue;

        const content = fs.readFileSync(fullPath, 'utf-8');
        const lines = content.split('\n');

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const commentIndex = line.indexOf('//');
          const comment = commentIndex >= 0 ? line.slice(commentIndex) : '';
          if (/\b(TODO|FIXME|XXX|HACK|WIP|later)\b/i.test(comment)) {
            console.error(`  ${fullPath}:${i + 1}: ${line.trim()}`);
            violations++;
          }
        }
      }
    }
  }

  walkDir(process.cwd());

  if (violations > 0) {
    throw new Error(`Found ${violations} TODO/FIXME/XXX/HACK/WIP/later comment markers`);
  }

  console.log('✓ No TODO/FIXME/XXX/HACK/WIP/later comment markers found');
}

function checkNoConsoleLog() {
  console.log('🔍 Checking for console.log...');

  const excludeDirs = [
    'node_modules',
    '.next',
    'out',
    'drizzle',
    'coverage',
    'playwright-report',
    'test-results',
    '.git',
    'scripts',
  ];
  let violations = 0;

  function walkDir(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        if (!excludeDirs.includes(entry.name)) {
          walkDir(fullPath);
        }
      } else if (entry.isFile() && (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx'))) {
        const content = fs.readFileSync(fullPath, 'utf-8');
        const lines = content.split('\n');

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (
            /\bconsole\.(log|debug|info|warn|error)\b/.test(line) &&
            !line.trim().startsWith('//')
          ) {
            if (!fullPath.includes('pino') && !fullPath.includes('logger')) {
              console.error(`  ${fullPath}:${i + 1}: ${line.trim()}`);
              violations++;
            }
          }
        }
      }
    }
  }

  walkDir(process.cwd());

  if (violations > 0) {
    throw new Error(`Found ${violations} console.log statements`);
  }

  console.log('✓ No console.log found in application code');
}

function checkNoAny() {
  console.log("🔍 Checking for unjustified 'any'...");

  const excludeDirs = [
    'node_modules',
    '.next',
    'out',
    'drizzle',
    'coverage',
    'playwright-report',
    'test-results',
    '.git',
  ];
  let violations = 0;

  function walkDir(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        if (!excludeDirs.includes(entry.name)) {
          walkDir(fullPath);
        }
      } else if (entry.isFile() && (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx'))) {
        const content = fs.readFileSync(fullPath, 'utf-8');
        const lines = content.split('\n');

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const anyMatch = line.match(/:\s*any\b/);
          if (
            anyMatch &&
            !line.includes('// any:') &&
            !line.includes('@ts-expect-error') &&
            !line.trim().startsWith('//')
          ) {
            console.error(`  ${fullPath}:${i + 1}: ${line.trim()}`);
            violations++;
          }
        }
      }
    }
  }

  walkDir(process.cwd());

  if (violations > 0) {
    throw new Error(`Found ${violations} unjustified 'any' types`);
  }

  console.log("✓ No unjustified 'any' types found");
}

function checkStatusLabels() {
  console.log('🔍 Checking status labels consistency...');

  const nonStatusEnums = ['UserRole', 'Permission', 'KeluhanKategori'];

  let missingLabels = 0;

  for (const [enumName, enumObject] of Object.entries(domain)) {
    if (nonStatusEnums.includes(enumName)) continue;
    if (Array.isArray(enumObject)) continue;
    if (typeof enumObject !== 'object' || enumObject === null) continue;
    const values = Object.values(enumObject as Record<string, string>);
    if (values.length === 0) continue;
    if (!values.every((v) => typeof v === 'string')) continue;

    for (const value of values) {
      if (!(value in STATUS_LABELS)) {
        console.error(`  Missing label for status: ${value} (enum ${enumName})`);
        missingLabels++;
      }
    }
  }

  if (missingLabels > 0) {
    throw new Error(`Found ${missingLabels} missing status labels`);
  }

  console.log('✓ All status values have labels');
}

function checkPlaceholderText() {
  console.log('🔍 Checking for placeholder text...');

  const excludeDirs = [
    'node_modules',
    '.next',
    'out',
    'drizzle',
    'coverage',
    'playwright-report',
    'test-results',
    '.git',
  ];
  const placeholders = ['lorem ipsum', 'john doe', 'nama pelanggan', 'xxx', 'rp 0'];
  let violations = 0;

  function walkDir(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        if (!excludeDirs.includes(entry.name)) {
          walkDir(fullPath);
        }
      } else if (
        entry.isFile() &&
        (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx') || entry.name.endsWith('.json'))
      ) {
        const relativePath = path.relative(process.cwd(), fullPath);
        if (relativePath === 'scripts/check-consistency.ts') continue;

        const content = fs.readFileSync(fullPath, 'utf-8').toLowerCase();

        for (const placeholder of placeholders) {
          if (content.includes(placeholder)) {
            console.error(`  ${fullPath}: Contains placeholder "${placeholder}"`);
            violations++;
          }
        }
      }
    }
  }

  walkDir(process.cwd());

  if (violations > 0) {
    throw new Error(`Found ${violations} placeholder text occurrences`);
  }

  console.log('✓ No placeholder text found');
}

async function main() {
  console.log('🔍 Checking code consistency...\n');

  checkNoTodo();
  checkNoConsoleLog();
  checkNoAny();
  checkStatusLabels();
  checkPlaceholderText();

  console.log('\n✅ All consistency checks passed!');
}

main().catch((err: Error) => {
  console.error('\n❌ Consistency check failed:', err.message);
  process.exit(1);
});
