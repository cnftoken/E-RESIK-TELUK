import * as fs from 'fs';
import * as path from 'path';

function checkVercelJson() {
  const vercelPath = path.resolve(process.cwd(), 'vercel.json');
  if (!fs.existsSync(vercelPath)) {
    throw new Error('vercel.json not found');
  }

  const content = fs.readFileSync(vercelPath, 'utf-8');
  let config: Record<string, unknown>;

  try {
    config = JSON.parse(content);
  } catch (e) {
    throw new Error(`vercel.json is not valid JSON: ${e}`);
  }

  console.log('✓ vercel.json is valid JSON');

  if ('region' in config) {
    throw new Error(
      "The 'region' property is not supported in vercel.json. Configure function regions in Vercel project settings."
    );
  }
  console.log('✓ vercel.json does not contain unsupported properties');

  const buildCommand = config.buildCommand as string | undefined;
  if (buildCommand && !buildCommand.includes('db:migrate')) {
    console.warn("⚠ Build command should include 'db:migrate' before 'next build'");
  }

  const crons = config.crons as Array<{ path: string; schedule: string }> | undefined;
  if (crons) {
    for (const cron of crons) {
      if (!cron.path || !cron.schedule) {
        throw new Error('Cron entry missing path or schedule');
      }

      const routePath = path.resolve(
        process.cwd(),
        'src/app/api/cron',
        cron.path.replace('/api/cron/', ''),
        'route.ts'
      );
      if (!fs.existsSync(routePath)) {
        throw new Error(`Cron route handler not found: ${routePath}`);
      }
      console.log(`✓ Cron route exists: ${cron.path}`);

      const scheduleParts = cron.schedule.split(' ');
      if (scheduleParts.length !== 5) {
        throw new Error(`Invalid cron schedule (must be 5 fields): ${cron.schedule}`);
      }
      console.log(`✓ Cron schedule valid: ${cron.schedule}`);
    }
  }

  return config;
}

function checkCronRoutes() {
  const cronDir = path.resolve(process.cwd(), 'src/app/api/cron');
  if (!fs.existsSync(cronDir)) {
    throw new Error('src/app/api/cron directory not found');
  }

  const routes = fs
    .readdirSync(cronDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  console.log(`✓ Found ${routes.length} cron route(s):`, routes.join(', '));

  for (const route of routes) {
    const routePath = path.join(cronDir, route, 'route.ts');
    const content = fs.readFileSync(routePath, 'utf-8');

    if (!content.includes('CRON_SECRET')) {
      throw new Error(`Cron route ${route} does not check CRON_SECRET`);
    }
    console.log(`✓ Cron route ${route} checks CRON_SECRET`);

    if (!content.includes('maxDuration')) {
      console.warn(`⚠ Cron route ${route} should declare maxDuration`);
    }
  }
}

function checkSecurityHeaders() {
  const vercelPath = path.resolve(process.cwd(), 'vercel.json');
  const content = fs.readFileSync(vercelPath, 'utf-8');
  const config = JSON.parse(content);

  const headers = config.headers as
    Array<{ source: string; headers: Array<{ key: string; value: string }> }> | undefined;
  if (!headers) {
    throw new Error('No headers configured in vercel.json');
  }

  const requiredHeaders = [
    'Strict-Transport-Security',
    'Content-Security-Policy',
    'X-Content-Type-Options',
    'Referrer-Policy',
    'X-Frame-Options',
  ];

  for (const header of requiredHeaders) {
    const found = headers.some((h) => h.headers.some((hh) => hh.key === header));
    if (!found) {
      throw new Error(`Missing required security header: ${header}`);
    }
    console.log(`✓ Security header configured: ${header}`);
  }
}

async function main() {
  console.log('🔍 Checking Vercel configuration...\n');

  checkVercelJson();
  checkCronRoutes();
  checkSecurityHeaders();

  console.log('\n✅ All Vercel checks passed!');
}

main().catch((err: Error) => {
  console.error('\n❌ Vercel check failed:', err.message);
  process.exit(1);
});
