'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import {
  submitMonthlyFinanceReportAction,
  type MonthlyReportActionState,
} from '@/server/actions/keuangan';

const initialState: MonthlyReportActionState = {};

export function LaporanPengesahanForm({ defaultPeriod }: { defaultPeriod: string }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(submitMonthlyFinanceReportAction, initialState);

  useEffect(() => {
    if (state.success) router.refresh();
  }, [router, state.success]);

  return (
    <form action={formAction} className="space-y-3">
      <label className="block space-y-1 text-sm">
        <span>Periode laporan keuangan</span>
        <input
          type="month"
          name="periode"
          required
          defaultValue={defaultPeriod}
          className="h-10 w-full rounded-md border bg-background px-3"
        />
      </label>
      {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      {state.success && <p role="status" className="text-sm text-green-700">Laporan berhasil diajukan kepada Ketua.</p>}
      <Button type="submit" disabled={pending}>
        {pending ? 'Mengirim...' : 'Ajukan Pengesahan'}
      </Button>
      <p className="text-xs text-muted-foreground">
        Hanya buku kas yang sudah ditutup dan saldo akhirnya konsisten yang dapat diajukan.
      </p>
    </form>
  );
}
