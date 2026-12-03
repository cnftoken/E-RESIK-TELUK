'use client';

import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { revokePenggunaSessionsAction } from '@/server/actions/pengguna';

export function PenggunaRevokeSessionsButton({ userId }: { userId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function revokeSessions() {
    if (!window.confirm('Cabut semua sesi login pengguna ini? Pengguna harus login kembali.')) {
      return;
    }

    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await revokePenggunaSessionsAction(userId);
      if ('error' in result) {
        setError(result.error);
        return;
      }
      setMessage(
        result.revoked > 0
          ? `${result.revoked} sesi berhasil dicabut.`
          : 'Tidak ada sesi aktif untuk dicabut.'
      );
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        className="btn btn-sm btn-ghost hover:text-destructive"
        title="Cabut semua sesi"
        aria-label="Cabut semua sesi pengguna"
        disabled={pending}
        onClick={revokeSessions}
      >
        <LogOut className="size-4" />
      </button>
      {error ? (
        <span role="alert" className="max-w-48 text-xs text-destructive">
          {error}
        </span>
      ) : null}
      {message ? (
        <span role="status" className="max-w-48 text-xs text-muted-foreground">
          {message}
        </span>
      ) : null}
    </div>
  );
}
