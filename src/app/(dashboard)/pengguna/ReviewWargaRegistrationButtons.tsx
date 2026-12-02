'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { PendaftaranWargaStatus } from '@/lib/domain';
import { reviewWargaRegistrationAction } from '@/server/actions/registration';

export function ReviewWargaRegistrationButtons({
  requestId,
  canApprove,
}: {
  requestId: string;
  canApprove: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [processingDecision, setProcessingDecision] = useState<
    PendaftaranWargaStatus.APPROVED | PendaftaranWargaStatus.REJECTED | null
  >(null);

  function review(decision: PendaftaranWargaStatus.APPROVED | PendaftaranWargaStatus.REJECTED) {
    const confirmation =
      decision === PendaftaranWargaStatus.APPROVED
        ? 'Setujui permohonan dan tautkan akun ke data pelanggan ini?'
        : 'Tolak permohonan dan hapus akun yang belum aktif?';
    if (!window.confirm(confirmation)) return;

    setError(null);
    setProcessingDecision(decision);
    startTransition(async () => {
      try {
        const result = await reviewWargaRegistrationAction(requestId, decision);
        if ('error' in result) {
          setError(result.error);
          return;
        }
        router.refresh();
      } catch {
        setError('Tidak dapat memproses permohonan. Silakan coba kembali.');
      } finally {
        setProcessingDecision(null);
      }
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex gap-2">
        <button
          type="button"
          className="btn btn-sm btn-primary"
          disabled={pending || !canApprove}
          onClick={() => review(PendaftaranWargaStatus.APPROVED)}
        >
          {processingDecision === PendaftaranWargaStatus.APPROVED ? 'Memproses...' : 'Setujui'}
        </button>
        <button
          type="button"
          className="btn btn-sm btn-outline"
          disabled={pending}
          onClick={() => review(PendaftaranWargaStatus.REJECTED)}
        >
          {processingDecision === PendaftaranWargaStatus.REJECTED ? 'Memproses...' : 'Tolak'}
        </button>
      </div>
      {!canApprove ? (
        <span className="max-w-56 text-xs text-destructive">
          Data pelanggan tidak aktif; permohonan tidak dapat disetujui.
        </span>
      ) : null}
      {error ? (
        <span role="alert" className="max-w-56 text-xs text-destructive">
          {error}
        </span>
      ) : null}
    </div>
  );
}
