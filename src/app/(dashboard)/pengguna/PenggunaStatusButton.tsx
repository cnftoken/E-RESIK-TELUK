'use client';

import { useState, useTransition } from 'react';
import { Shield } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { setPenggunaActiveAction } from '@/server/actions/pengguna';

interface PenggunaStatusButtonProps {
  userId: string;
  isActive: boolean;
}

export function PenggunaStatusButton({ userId, isActive }: PenggunaStatusButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggleStatus() {
    const nextStatus = !isActive;
    const confirmation = nextStatus
      ? 'Aktifkan kembali akun pengguna ini?'
      : 'Nonaktifkan akun ini? Semua sesi aktif pengguna akan dicabut.';
    if (!window.confirm(confirmation)) return;

    setError(null);
    startTransition(async () => {
      const result = await setPenggunaActiveAction(userId, nextStatus);
      if ('error' in result) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        className="btn btn-sm btn-ghost hover:text-destructive"
        title={isActive ? 'Nonaktifkan' : 'Aktifkan'}
        aria-label={isActive ? 'Nonaktifkan pengguna' : 'Aktifkan pengguna'}
        disabled={pending}
        onClick={toggleStatus}
      >
        <Shield className={`size-4 ${!isActive ? 'text-muted-foreground' : ''}`} />
      </button>
      {error && (
        <span role="alert" className="max-w-48 text-xs text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}
