import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import { BrandWordmark } from '@/components/branding/BrandWordmark';
import { isInitialAdminSetupAvailable } from '@/server/services/initial-admin-setup';

import { LoginForm } from './LoginForm';

export const metadata = {
  title: 'Masuk',
  description: 'Masuk ke KPP MULIA SEJATI by E-RESIK-TELUK',
  robots: 'noindex, nofollow',
};

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  if (await isInitialAdminSetupAvailable()) {
    redirect('/setup');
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
          <p className="mt-2 text-muted-foreground">
            Sistem Manajemen Retribusi Sampah Kelurahan Teluk
          </p>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <h2 className="mb-2 text-center text-xl font-semibold">Masuk ke Akun</h2>
          <p className="mb-6 text-center text-sm text-muted-foreground">
            Gunakan email dan kata sandi Anda
          </p>
          <Suspense
            fallback={
              <div className="space-y-4">
                <div className="h-10 animate-pulse rounded bg-muted" />
                <div className="h-10 animate-pulse rounded bg-muted" />
                <div className="h-10 animate-pulse rounded bg-muted" />
              </div>
            }
          >
            <LoginForm />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Belum memiliki akun warga?{' '}
          <Link href="/register" className="text-primary hover:underline">
            Daftar dan tunggu persetujuan
          </Link>
        </p>
      </div>
    </main>
  );
}
