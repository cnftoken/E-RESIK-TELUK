'use client';

interface Props {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function LaporanError({ reset }: Props) {
  return (
    <div role="alert" className="mx-auto max-w-3xl space-y-3 rounded-md border p-6">
      <h2 className="font-semibold">Laporan tidak dapat dimuat</h2>
      <p className="text-sm text-muted-foreground">
        Terjadi kesalahan saat mengambil data laporan. Coba muat ulang bagian ini.
      </p>
      <button
        type="button"
        onClick={reset}
        className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground"
      >
        Coba lagi
      </button>
    </div>
  );
}
