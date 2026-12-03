'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { setPenggunaWilayahAction } from '@/server/actions/pengguna';

interface WilayahOption {
  id: string;
  nama: string;
}

export function PenggunaWilayahButton({
  userId,
  wilayahId,
  wilayahOptions,
}: {
  userId: string;
  wilayahId: string | null;
  wilayahOptions: WilayahOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function changeWilayah(nextWilayahId: string) {
    if (!nextWilayahId || nextWilayahId === wilayahId) {
      return;
    }
    const label = wilayahOptions.find((item) => item.id === nextWilayahId)?.nama ?? 'wilayah baru';
    if (
      !window.confirm(
        `Pindahkan cakupan tugas pengguna ke ${label}? Akses data akan mengikuti wilayah baru.`
      )
    ) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await setPenggunaWilayahAction(userId, nextWilayahId);
      if ('error' in result) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex max-w-48 flex-col gap-1">
      <select
        aria-label="Ubah wilayah tugas"
        value={wilayahId ?? ''}
        disabled={pending || wilayahOptions.length === 0}
        onChange={(event) => changeWilayah(event.target.value)}
        className="h-9 rounded-md border border-input bg-background px-2 text-xs"
      >
        <option value="" disabled>
          Belum ditetapkan
        </option>
        {wilayahOptions.map((item) => (
          <option key={item.id} value={item.id}>
            {item.nama}
          </option>
        ))}
      </select>
      {error ? (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      ) : null}
    </div>
  );
}
