import { ArrowLeft, Calculator } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getServerSession } from '@/lib/auth-server';
import { getCurrentPeriod } from '@/lib/wib';
import { canWriteKas } from '@/server/auth/page-access';

import { KasTambahForm } from './KasTambahForm';

export default async function KasTambahPage({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string }>;
}) {
  const session = await getServerSession();
  if (!session?.user || !canWriteKas(session.user)) {
    redirect('/dashboard');
  }

  const { periode: periodeParam } = await searchParams;
  const selectedPeriode = periodeParam || getCurrentPeriod();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/kas" className="btn btn-ghost">
          <ArrowLeft className="mr-1 size-4" />
          Kembali
        </Link>
        <div className="flex-1">
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
            <Calculator className="size-6" />
            Tambah Buku Kas
          </h1>
          <p className="text-muted-foreground">Buat buku kas baru untuk periode tertentu</p>
        </div>
      </div>

      <KasTambahForm selectedPeriode={selectedPeriode} />
    </div>
  );
}
