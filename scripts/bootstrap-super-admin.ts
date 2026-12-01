import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });
dotenv.config();

async function main(): Promise<void> {
  if (process.env.SUPER_ADMIN_BOOTSTRAP !== 'true') {
    console.log('Bootstrap akun Ketua tidak diaktifkan.');
    return;
  }

  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD;
  const name = process.env.SUPER_ADMIN_NAME?.trim() || 'Ketua';

  if (!email || !password) {
    throw new Error('SUPER_ADMIN_EMAIL dan SUPER_ADMIN_PASSWORD wajib diisi.');
  }
  if (password.length < 12 || password.length > 128) {
    throw new Error('SUPER_ADMIN_PASSWORD harus 12–128 karakter.');
  }

  const [
    { and, eq },
    { createPgAdapter },
    { createAuth },
    { UserRole },
    { accounts, sessions, users },
  ] = await Promise.all([
    import('drizzle-orm'),
    import('../src/db/adapters/pg'),
    import('../src/lib/create-auth'),
    import('../src/lib/domain'),
    import('../src/db/schema'),
  ]);

  const directConnectionString = process.env.DATABASE_URL_UNPOOLED;
  if (!directConnectionString) {
    throw new Error('DATABASE_URL_UNPOOLED wajib diisi untuk bootstrap akun Ketua.');
  }
  const { db, pool } = createPgAdapter(directConnectionString);

  try {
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

      if (process.env.SUPER_ADMIN_RESET_PASSWORD !== 'true') {
        console.log('Akun Ketua sudah ada; tidak ada perubahan.');
        return;
      }

      const { hashPassword } = await import('better-auth/crypto');
      const [credential] = await db
        .select({ id: accounts.id })
        .from(accounts)
        .where(
          and(
            eq(accounts.userId, existing.id),
            eq(accounts.providerId, 'credential')
          )
        )
        .limit(1);

      if (!credential) {
        throw new Error('Akun Ketua tidak memiliki kredensial password Better Auth.');
      }

      const passwordHash = await hashPassword(password);
      await db.transaction(async (tx) => {
        await tx
          .update(accounts)
          .set({ password: passwordHash })
          .where(eq(accounts.id, credential.id));
        await tx.delete(sessions).where(eq(sessions.userId, existing.id));
      });

      console.log('Password akun Ketua berhasil dirotasi dan seluruh sesi lama dicabut.');
      return;
    }

    const auth = createAuth(db);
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
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('Bootstrap akun Ketua gagal:', error);
  process.exitCode = 1;
});
