import * as fs from 'fs';
import * as path from 'path';

function checkNoTodo() {
  console.log('🔍 Checking for TODO/FIXME/XXX/HACK/WIP/later...');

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
  const excludeFiles = ['.md', '.json', '.lock'];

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
        if (excludeFiles.some((ext) => entry.name.endsWith(ext))) continue;

        const content = fs.readFileSync(fullPath, 'utf-8');
        const lines = content.split('\n');

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (
            /\b(TODO|FIXME|XXX|HACK|WIP|later)\b/i.test(line) &&
            !line.trim().startsWith('//') &&
            !line.trim().startsWith('*')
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
    throw new Error(`Found ${violations} TODO/FIXME/XXX/HACK/WIP/later comments`);
  }

  console.log('✓ No TODO/FIXME/XXX/HACK/WIP/later found');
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
  const excludeFiles = [
    'src/app/api/cron/generate-tagihan/route.ts',
    'src/app/api/cron/process-outbox/route.ts',
    'src/app/api/cron/send-reminders/route.ts',
    'src/db/seed.ts',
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
        const relativePath = path.relative(process.cwd(), fullPath);
        if (excludeFiles.some((f) => relativePath.endsWith(f))) continue;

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

  const labelsPath = path.resolve(process.cwd(), 'src/lib/domain/labels.ts');
  const labelsContent = fs.readFileSync(labelsPath, 'utf-8');

  const statusLabelsMatch = labelsContent.match(
    /export const STATUS_LABELS: Record<string, string> = \{([\s\S]+?)\n\}/
  );
  if (!statusLabelsMatch) {
    throw new Error('STATUS_LABELS not found in labels.ts');
  }

  const domainPath = path.resolve(process.cwd(), 'src/lib/domain/index.ts');
  const domainContent = fs.readFileSync(domainPath, 'utf-8');

  const enumMatches = domainContent.match(/export enum (\w+)\s*{([^}]+)}/g);
  if (!enumMatches) {
    throw new Error('No enums found in domain/index.ts');
  }

  // Enums that are NOT status enums (should be excluded from label check)
  const nonStatusEnums = ['Permission'];

  let missingLabels = 0;

  for (const enumMatch of enumMatches) {
    const enumName = enumMatch.match(/export enum (\w+)/)?.[1];
    if (nonStatusEnums.includes(enumName ?? '')) {
      continue;
    }
    const values =
      enumMatch
        .match(/{([^}]+)}/)?.[1]
        .split(',')
        .map((v) => v.trim().split('=')[0].trim().toLowerCase())
        .filter(Boolean) ?? [];

    for (const value of values) {
      // Check for both quoted and unquoted key formats
      const quotedKey = `"${value}":`;
      const unquotedKey = `${value}:`;
      if (!labelsContent.includes(quotedKey) && !labelsContent.includes(unquotedKey)) {
        console.error(`  Missing label for status: ${value}`);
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
    'scripts',
  ];
  const excludeFiles = [
    'src/components/ui/input.tsx',
    'src/app/(auth)/login/LoginForm.tsx',
    'src/app/(dashboard)/pengguna/page.tsx',
    'src/app/(dashboard)/wilayah/page.tsx',
    'src/app/(dashboard)/kategori/page.tsx',
    'src/app/(dashboard)/pelanggan/page.tsx',
    'src/app/(dashboard)/tarif/page.tsx',
    'src/app/(dashboard)/tarif/tambah/page.tsx',
    'src/app/(dashboard)/tarif/[id]/edit/page.tsx',
    'src/app/(dashboard)/tagihan/page.tsx',
    'src/app/(dashboard)/tagihan/generate/page.tsx',
    'src/app/(dashboard)/pembayaran/page.tsx',
    'src/app/(dashboard)/pembayaran/tambah/page.tsx',
    'src/app/(dashboard)/setoran/page.tsx',
    'src/app/(dashboard)/setoran/tambah/page.tsx',
    'src/app/(dashboard)/setoran/[id]/page.tsx',
    'src/app/(dashboard)/kas/page.tsx',
    'src/app/(dashboard)/kas/tambah/page.tsx',
    'src/app/(dashboard)/tunggakan/page.tsx',
    'src/app/(dashboard)/tunggakan/[id]/page.tsx',
    'src/components/ui/select.tsx',
    'src/components/ui/textarea.tsx',
  ];
  const placeholders = ['lorem ipsum', 'john doe', 'nama pelanggan', 'xxx', 'rp 0', 'placeholder'];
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
        if (excludeFiles.some((f) => relativePath.endsWith(f))) continue;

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
