import { redirect } from 'next/navigation';

import { BrandWordmark } from '@/components/branding/BrandWordmark';
import { isInitialAdminSetupAvailable } from '@/server/services/initial-admin-setup';

import { InitialAdminSetupForm } from './InitialAdminSetupForm';

export const metadata = {
  title: 'Setup Admin Pertama',
  description: 'Buat akun Ketua pertama untuk KPP MULIA SEJATI by E-RESIK-TELUK',
  robots: 'noindex, nofollow',
};

export const dynamic = 'force-dynamic';

export default async function InitialAdminSetupPage() {
  if (!(await isInitialAdminSetupAvailable())) {
    redirect('/login');
  }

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
          <p className="mt-2 text-muted-foreground">Setup administrator pertama</p>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <h2 className="mb-2 text-center text-xl font-semibold">Buat akun Ketua</h2>
          <p className="mb-6 text-center text-sm text-muted-foreground">
            Akun ini menjadi administrator pertama. Setup hanya tersedia sebelum ada pengguna
            terdaftar.
          </p>
          <InitialAdminSetupForm />
        </div>
      </div>
    </main>
  );
}
