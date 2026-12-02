import Link from 'next/link';

import { BrandWordmark } from '@/components/branding/BrandWordmark';

import { AcceptInvitationForm } from './AcceptInvitationForm';

export const metadata = {
  title: 'Terima Undangan',
  description: 'Aktifkan akun KPP MULIA SEJATI by E-RESIK-TELUK melalui tautan undangan',
  robots: 'noindex, nofollow',
};

export default async function AcceptInvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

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
          <p className="mt-2 text-muted-foreground">Aktivasi akun warga atau pengurus</p>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <h2 className="mb-2 text-center text-xl font-semibold">Terima Undangan</h2>
          {token ? (
            <AcceptInvitationForm token={token} />
          ) : (
            <p className="text-sm text-destructive" role="alert">
              Tautan undangan tidak lengkap. Minta tautan baru kepada Sekretaris.
            </p>
          )}
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          <Link href="/login" className="text-primary hover:underline">
            Kembali ke Masuk
          </Link>
        </p>
      </div>
    </main>
  );
}
