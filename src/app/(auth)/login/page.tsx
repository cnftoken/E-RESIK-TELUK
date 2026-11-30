import { Suspense } from 'react';

import { LoginForm } from './LoginForm';

export const metadata = {
  title: 'Masuk',
  description: 'Masuk ke E-RESIK-TELUK',
  robots: 'noindex, nofollow',
};

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-foreground">E-RESIK-TELUK</h1>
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
          Belum punya akun?{' '}
          <a href="/register" className="text-primary hover:underline">
            Daftar sebagai Warga
          </a>
        </p>
      </div>
    </main>
  );
}
