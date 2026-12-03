export default function KeuanganLoading() {
  return (
    <div
      className="mx-auto max-w-7xl space-y-6"
      aria-busy="true"
      aria-label="Memuat modul Keuangan"
    >
      <div className="h-9 w-48 animate-pulse rounded-md bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-xl border bg-muted/40" />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-xl border bg-muted/40" />
      <div className="h-96 animate-pulse rounded-xl border bg-muted/40" />
    </div>
  );
}
