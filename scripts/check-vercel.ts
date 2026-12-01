import * as fs from 'node:fs';
import * as path from 'node:path';

type HeaderEntry = { key: string; value: string };
type VercelConfig = {
  buildCommand?: string;
  installCommand?: string;
  framework?: string;
  regions?: string[];
  functions?: Record<string, { maxDuration?: number }>;
  headers?: Array<{ source: string; headers: HeaderEntry[] }>;
  crons?: Array<{ path: string; schedule: string }>;
};

const requiredCronJobs = [
  { path: '/api/cron/generate-tagihan', schedule: '5 17 * * *' },
  { path: '/api/cron/tandai-tunggakan', schedule: '15 17 * * *' },
  { path: '/api/cron/proses-outbox', schedule: '0 * * * *' },
  { path: '/api/cron/periksa-invariant', schedule: '30 17 * * *' },
] as const;

const requiredHeaders: Record<string, (value: string) => boolean> = {
  'Strict-Transport-Security': (value) => value.includes('max-age=31536000'),
  'Content-Security-Policy': (value) =>
    value.includes("default-src 'self'") && value.includes("frame-ancestors 'none'"),
  'X-Content-Type-Options': (value) => value.toLowerCase() === 'nosniff',
  'Referrer-Policy': (value) => value === 'strict-origin-when-cross-origin',
  'X-Frame-Options': (value) => value.toUpperCase() === 'DENY',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readVercelConfig(): VercelConfig {
  const vercelPath = path.resolve(process.cwd(), 'vercel.json');
  if (!fs.existsSync(vercelPath)) {
    throw new Error('vercel.json not found');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(vercelPath, 'utf-8'));
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid JSON';
    throw new Error(`vercel.json is not valid JSON: ${message}`);
  }

  if (!isRecord(parsed)) {
    throw new Error('vercel.json root must be a JSON object');
  }

  return parsed as unknown as VercelConfig;
}

function checkBuildAndRegion(config: VercelConfig): void {
  if (config.framework !== 'nextjs') {
    throw new Error('Vercel framework must be nextjs');
  }

  if (!Array.isArray(config.regions) || !config.regions.includes('sin1')) {
    throw new Error('Vercel regions must include sin1 (Singapore)');
  }

  if (
    typeof config.installCommand !== 'string' ||
    !config.installCommand.includes('--frozen-lockfile')
  ) {
    throw new Error('Vercel installCommand must use pnpm install --frozen-lockfile');
  }

  const buildCommand = config.buildCommand ?? '';
  const migrationPosition = buildCommand.indexOf('db:migrate');
  const buildPosition = buildCommand.indexOf('pnpm build');
  if (migrationPosition < 0 || buildPosition < 0 || migrationPosition > buildPosition) {
    throw new Error('Vercel buildCommand must run pnpm db:migrate before pnpm build');
  }

  if ('region' in config) {
    throw new Error("Use the plural 'regions' property; 'region' is unsupported.");
  }

  console.log('✓ Framework, Singapore region, frozen install, and migration-before-build contract');
}

function getCronRouteFile(routePath: string): string {
  if (!routePath.startsWith('/api/cron/')) {
    throw new Error(`Cron path is outside /api/cron: ${routePath}`);
  }
  const routeName = routePath.slice('/api/cron/'.length);
  if (!/^[a-z0-9-]+$/.test(routeName)) {
    throw new Error(`Invalid cron route name: ${routePath}`);
  }
  return path.resolve(process.cwd(), 'src/app/api/cron', routeName, 'route.ts');
}

function checkCronJobs(config: VercelConfig): void {
  if (!Array.isArray(config.crons)) {
    throw new Error('vercel.json must declare all PRD cron jobs');
  }

  const configuredJobs = Array.isArray(config.crons) ? config.crons : [];
  const usesExternalScheduler = configuredJobs.length === 0;
  const actualJobs = new Map(configuredJobs.map((job) => [job.path, job.schedule]));

  if (!usesExternalScheduler && configuredJobs.length !== requiredCronJobs.length) {
    throw new Error('Vercel cron configuration must include every PRD job exactly once');
  }

  for (const job of requiredCronJobs) {
    if (!usesExternalScheduler && actualJobs.get(job.path) !== job.schedule) {
      throw new Error(`Cron ${job.path} must use schedule "${job.schedule}"`);
    }

    const routeFile = getCronRouteFile(job.path);
    if (!fs.existsSync(routeFile)) {
      throw new Error(`Cron route handler not found: ${routeFile}`);
    }

    const routeSource = fs.readFileSync(routeFile, 'utf-8');
    if (!routeSource.includes('CRON_SECRET')) {
      throw new Error(`Cron route ${job.path} does not validate CRON_SECRET`);
    }

    const functionConfig =
      config.functions?.[`src/app/api/cron/${job.path.slice('/api/cron/'.length)}/route.ts`];
    if (
      !functionConfig ||
      !Number.isInteger(functionConfig.maxDuration) ||
      (functionConfig.maxDuration ?? 0) < 1
    ) {
      throw new Error(
        `Cron ${job.path} must declare a positive maxDuration in vercel.json functions`
      );
    }

    console.log(
      `✓ Cron route, authorization, and maxDuration: ${job.path}${usesExternalScheduler ? ' (external scheduler required)' : ` (${job.schedule})`}`
    );
  }
}

function checkSecurityHeaders(config: VercelConfig): void {
  if (!Array.isArray(config.headers)) {
    throw new Error('No headers configured in vercel.json');
  }

  const globalHeaderRule = config.headers.find((entry) => entry.source === '/(.*)');
  if (!globalHeaderRule || !Array.isArray(globalHeaderRule.headers)) {
    throw new Error('Security headers must apply to all routes using source /(.*)');
  }

  const configuredHeaders = new Map(
    globalHeaderRule.headers.map((header) => [header.key.toLowerCase(), header.value])
  );

  for (const [name, validate] of Object.entries(requiredHeaders)) {
    const value = configuredHeaders.get(name.toLowerCase());
    if (!value || !validate(value)) {
      throw new Error(`Missing or invalid security header: ${name}`);
    }
    console.log(`✓ Security header configured: ${name}`);
  }
}

function main(): void {
  console.log('Checking Vercel configuration against PRD 11.9...');

  const config = readVercelConfig();
  checkBuildAndRegion(config);
  checkCronJobs(config);
  checkSecurityHeaders(config);

  console.log('All Vercel configuration checks passed.');
}

try {
  main();
} catch (error) {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error(`Vercel configuration check failed: ${message}`);
  process.exitCode = 1;
}
