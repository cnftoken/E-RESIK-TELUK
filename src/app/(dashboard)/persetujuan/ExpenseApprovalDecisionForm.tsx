'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import {
  decideExpenseApprovalAction,
  type ExpenseApprovalActionState,
} from '@/server/actions/keuangan';

const initialState: ExpenseApprovalActionState = {};

export function ExpenseApprovalDecisionForm({ requestId, submitLabel = 'Setujui dan Realisasikan' }: { requestId: string; submitLabel?: string }) {
  const router = useRouter();
  const action = decideExpenseApprovalAction.bind(null, requestId);
  const [state, formAction, pending] = useActionState(action, initialState);

  useEffect(() => {
    if (state.success) router.refresh();
  }, [router, state.success]);

  return (
    <form action={formAction} className="space-y-3 border-t pt-4">
      <label className="block space-y-1 text-sm">
        <span>Catatan keputusan (wajib untuk penolakan)</span>
        <textarea
          name="alasan"
          rows={2}
          maxLength={1000}
          className="w-full rounded-md border bg-background px-3 py-2"
          placeholder="Catatan pemeriksaan Ketua"
        />
      </label>
      {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      {state.success && <p role="status" className="text-sm text-green-700">Keputusan berhasil disimpan.</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="keputusan" value="setujui" disabled={pending}>
          {pending ? 'Memproses...' : submitLabel}
        </Button>
        <Button type="submit" name="keputusan" value="tolak" variant="destructive" disabled={pending}>
          Tolak Pengajuan
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Saldo dan status buku kas divalidasi ulang sebelum jurnal dibuat.
      </p>
    </form>
  );
}
