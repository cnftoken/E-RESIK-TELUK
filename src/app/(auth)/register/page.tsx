import { eq } from 'drizzle-orm';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { BrandWordmark } from '@/components/branding/BrandWordmark';
import { db } from '@/db';
import { kategori, wilayah } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';

import { RegisterForm } from './RegisterForm';

export const metadata = {
  title: 'Pendaftaran Pelanggan',
  description: 'Pendaftaran pelanggan baru KPP MULIA SEJATI by E-RESIK-TELUK',
  robots: 'noindex, nofollow',
};

export default async function RegisterPage() {
  const session = await getServerSession();
  if (session?.user) redirect(session.user.role === UserRole.WARGA ? '/portal' : '/dashboard');

  const [categories, regions] = await Promise.all([
    db
      .select({ id: kategori.id, nama: kategori.nama })
      .from(kategori)
      .where(eq(kategori.isActive, true))
      .orderBy(kategori.nama),
    db
      .select({ id: wilayah.id, kode: wilayah.kode, nama: wilayah.nama })
      .from(wilayah)
      .where(eq(wilayah.isActive, true))
      .orderBy(wilayah.nama),
  ]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-2xl">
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
          <h2 className="mb-2 text-center text-xl font-semibold">Pendaftaran Pelanggan Baru</h2>
          <p className="mb-6 text-center text-sm text-muted-foreground">
            Isi data pelanggan dengan benar. Akun dan data pelanggan langsung aktif setelah
            pendaftaran berhasil. Pelanggan yang sudah terdaftar tidak dapat mendaftar ulang.
          </p>
          <RegisterForm categories={categories} regions={regions} />
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Sudah memiliki akun?{' '}
          <Link href="/login" className="text-primary hover:underline">
            Masuk
          </Link>
        </p>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          Lupa password? Hubungi admin untuk mengajukan reset password.
        </p>
      </div>
    </main>
  );
}
