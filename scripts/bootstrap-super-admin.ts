import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import * as dotenv from 'dotenv';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';

import * as schema from '../src/db/schema';
import { UserRole } from '../src/lib/domain';

dotenv.config({ path: '.env.local' });
dotenv.config();

const email = process.env.SUPER_ADMIN_EMAIL;
const password = process.env.SUPER_ADMIN_PASSWORD;
const name = process.env.SUPER_ADMIN_NAME ?? 'Super Admin';

if (!email || !password) {
  throw new Error('SUPER_ADMIN_EMAIL dan SUPER_ADMIN_PASSWORD wajib diisi.');
}
if (password.length < 8) {
  throw new Error('SUPER_ADMIN_PASSWORD minimal 8 karakter.');
}

const connectionString = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL_UNPOOLED atau DATABASE_URL wajib diisi.');
}

async function main(adminEmail: string, adminPassword: string): Promise<void> {
  const conn = connectionString;
  const pool = new Pool({ connectionString: conn, max: 1 });
  const db = drizzle(pool, { schema });

  try {
    const existing = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, adminEmail))
      .limit(1);

    if (existing.length > 0) {
      console.log(`Super admin ${adminEmail} sudah ada; tidak ada perubahan.`);
      return;
    }

    const userId = randomUUID();
    const accountId = randomUUID();
    const { hash } = await import('bcryptjs');
    const passwordHash = await hash(adminPassword, 10);

    await db.transaction(async (tx) => {
      await tx.insert(schema.users).values({
        id: userId,
        email: adminEmail,
        name,
        role: UserRole.KETUA,
        isActive: true,
        emailVerified: true,
      });
      await tx.insert(schema.accounts).values({
        id: accountId,
        userId,
        accountId: userId,
        providerId: 'credential',
        password: passwordHash,
      });
    });

    console.log(`Super admin ${adminEmail} dibuat dengan peran ketua.`);
  } finally {
    await pool.end();
  }
}

main(email, password).catch((error: unknown) => {
  console.error('Bootstrap super admin gagal:', error);
  process.exitCode = 1;
});
