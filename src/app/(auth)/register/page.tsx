import { eq } from 'drizzle-orm';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { BrandWordmark } from '@/components/branding/BrandWordmark';
import { db } from '@/db';
import { kategori } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';

import { RegisterForm } from './RegisterForm';

export const metadata = {
  title: 'Daftar Akun Warga',
  description: 'Ajukan pendaftaran akun warga KPP MULIA SEJATI by E-RESIK-TELUK',
  robots: 'noindex, nofollow',
};

export default async function RegisterPage() {
  const session = await getServerSession();
  if (session?.user) {
    redirect(session.user.role === UserRole.WARGA ? '/portal' : '/dashboard');
  }

  const categories = await db
    .select({ id: kategori.id, nama: kategori.nama })
    .from(kategori)
    .where(eq(kategori.isActive, true))
    .orderBy(kategori.nama);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1>
            <BrandWordmark
              nameClassName="text-3xl font-bold text-foreground"
              byClassName="mt-1 text-xs font-medium tracking-[0.08em] text-muted-foreground"
            />
          </h1>
          <p className="mt-2 text-muted-foreground">
            Sistem Manajemen Retribusi Sampah Kelurahan Teluk
          </p>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <h2 className="mb-2 text-center text-xl font-semibold">Daftar Akun Warga</h2>
          <p className="mb-6 text-center text-sm text-muted-foreground">
            Isi data akun. Nomor pelanggan bersifat opsional; nomor yang tidak cocok tidak akan
            menggagalkan pendaftaran. Akun baru aktif setelah disetujui administrator.
          </p>
          <RegisterForm categories={categories} />
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Sudah memiliki akun?{' '}
          <Link href="/login" className="text-primary hover:underline">
            Masuk
          </Link>
        </p>
      </div>
    </main>
  );
}
