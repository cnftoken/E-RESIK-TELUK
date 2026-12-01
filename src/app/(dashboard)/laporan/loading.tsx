export default function LaporanLoading() {
  return (
    <div role="status" aria-live="polite" className="mx-auto max-w-7xl space-y-4">
      <p className="text-sm text-muted-foreground">Memuat laporan...</p>
      <div className="h-10 animate-pulse rounded-md bg-muted" />
      <div className="h-64 animate-pulse rounded-md bg-muted" />
      <div className="h-64 animate-pulse rounded-md bg-muted" />
    </div>
  );
}
