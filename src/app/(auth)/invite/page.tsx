import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import { BrandWordmark } from '@/components/branding/BrandWordmark';
import { getServerSession } from '@/lib/auth-server';
import { listActiveWilayahAssignmentAction } from '@/server/actions/wilayah-list';
import { canManageUsers } from '@/server/auth/page-access';

import { InviteForm } from './InviteForm';

export const metadata = {
  title: 'Undang Pengguna',
  description: 'Buat tautan undangan pengguna KPP MULIA SEJATI by E-RESIK-TELUK',
  robots: 'noindex, nofollow',
};

export default async function InvitePage() {
  const session = await getServerSession();
  if (!session?.user) redirect('/login');
  if (!canManageUsers(session.user)) redirect('/dashboard');

  const wilayahResult = await listActiveWilayahAssignmentAction();
  const wilayahOptions = 'wilayah' in wilayahResult ? wilayahResult.wilayah : [];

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
          <h2 className="mb-2 text-center text-xl font-semibold">Undang Pengurus Baru</h2>
          <p className="mb-6 text-center text-sm text-muted-foreground">
            Pendaftaran pelanggan dilakukan melalui formulir pendaftaran mandiri. Undangan ini
            khusus untuk akun pengurus.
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
            <InviteForm actorRole={session.user.role} wilayahOptions={wilayahOptions} />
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
