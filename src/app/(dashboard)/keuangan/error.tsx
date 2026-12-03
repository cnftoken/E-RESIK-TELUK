'use client';

import { Button } from '@/components/ui/button';

export default function KeuanganError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center gap-4 text-center">
      <h2 className="text-xl font-semibold">Modul Keuangan tidak dapat dimuat</h2>
      <p className="text-sm text-muted-foreground">
        Terjadi kendala saat mengambil data keuangan. Silakan coba muat ulang halaman.
      </p>
      <Button onClick={reset}>Coba Lagi</Button>
    </div>
  );
}
