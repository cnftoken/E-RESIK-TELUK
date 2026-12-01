import { eq } from 'drizzle-orm';
import * as dotenv from 'dotenv';

import { db } from '../src/db';
import { auth } from '../src/lib/auth';
import { UserRole } from '../src/lib/domain';
import { users } from '../src/db/schema';

dotenv.config({ path: '.env.local' });
dotenv.config();

const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.SUPER_ADMIN_PASSWORD;
const name = process.env.SUPER_ADMIN_NAME?.trim() || 'Ketua';

if (!email || !password) {
  throw new Error('SUPER_ADMIN_EMAIL dan SUPER_ADMIN_PASSWORD wajib diisi.');
}
if (password.length < 12 || password.length > 128) {
  throw new Error('SUPER_ADMIN_PASSWORD harus 12–128 karakter.');
}

async function main(): Promise<void> {
  const [existing] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing) {
    if (existing.role !== UserRole.KETUA) {
      throw new Error(
        'Email sudah terdaftar dengan peran berbeda. Bootstrap dihentikan tanpa mengubah akun yang ada.'
      );
    }
    console.log('Akun Ketua sudah ada; tidak ada perubahan.');
    return;
  }

  const result = await auth.api.signUpEmail({
    body: { email, password, name },
    headers: new Headers(),
  });

  await db
    .update(users)
    .set({
      role: UserRole.KETUA,
      emailVerified: true,
      isActive: true,
    })
    .where(eq(users.id, result.user.id));

  console.log('Akun Ketua awal berhasil dibuat.');
}

main().catch((error: unknown) => {
  console.error('Bootstrap akun Ketua gagal:', error);
  process.exitCode = 1;
});
