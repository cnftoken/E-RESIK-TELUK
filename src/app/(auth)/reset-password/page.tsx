import { Suspense } from 'react';

import { ResetPasswordForm } from './ResetPasswordForm';

export const metadata = {
  title: 'Reset Kata Sandi',
  description: 'Reset kata sandi akun E-RESIK-TELUK',
  robots: 'noindex, nofollow',
};

export const dynamic = 'force-dynamic';

export default async function ResetPasswordPage(
  _props: object,
  context: { searchParams?: Promise<{ token?: string }> }
) {
  const searchParams = context.searchParams;
  const params = searchParams ? await searchParams : { token: undefined };
  const token = params.token ?? '';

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
          <h2 className="mb-2 text-center text-xl font-semibold">Reset Kata Sandi</h2>
          <p className="mb-6 text-center text-sm text-muted-foreground">
            Buat kata sandi baru untuk akun Anda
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
            <ResetPasswordForm initialToken={token} />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          <a href="/login" className="text-primary hover:underline">
            Kembali ke Masuk
          </a>
        </p>
      </div>
    </main>
  );
}
