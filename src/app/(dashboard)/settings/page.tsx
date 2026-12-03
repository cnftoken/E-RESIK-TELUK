import { redirect } from 'next/navigation';

import { getServerSession } from '@/lib/auth-server';
import {
  canManageAdministrativeSettings,
  canManageFinancialSettings,
  canManageSettings,
} from '@/server/auth/page-access';
import { getPengaturanUmum } from '@/server/services/pengaturan';

import { PengaturanForm } from './PengaturanForm';

export default async function PengaturanPage() {
  const session = await getServerSession();
  if (!session?.user || !canManageSettings(session.user)) {
    redirect('/dashboard');
  }

  const pengaturan = await getPengaturanUmum();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Pengaturan Sistem</h1>
        <p className="text-muted-foreground">
          Identitas kelurahan, ketentuan tagihan, rekening, persetujuan, dan penanda tangan.
        </p>
      </div>
      <PengaturanForm
        value={pengaturan}
        canEditAdministrative={canManageAdministrativeSettings(session.user)}
        canEditFinancial={canManageFinancialSettings(session.user)}
      />
    </div>
  );
}
