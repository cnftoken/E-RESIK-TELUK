import { Suspense } from 'react';

import { InviteForm } from './InviteForm';

export const metadata = {
  title: 'Undukan Pengguna',
  description: 'Undukan pengguna baru ke E-RESIK-TELUK',
  robots: 'noindex, nofollow',
};

export default function InvitePage() {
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
          <h2 className="mb-2 text-center text-xl font-semibold">Undukan Pengguna Baru</h2>
          <p className="mb-6 text-center text-sm text-muted-foreground">
            Isi email dan peran pengguna yang akan diundang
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
            <InviteForm />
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
