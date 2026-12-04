import { and, desc, eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { db } from '@/db';
import { permintaanPersetujuan } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { PermintaanPersetujuanStatus, UserRole } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIBDateOnly, getCurrentPeriod } from '@/lib/wib';
import { getReports } from '@/server/services/laporan';
import { getReportAccessForUser } from '@/server/services/laporan-access';

import { LaporanExportActions } from './LaporanExportActions';
import { LaporanPengesahanForm } from '../persetujuan/LaporanPengesahanForm';

type SearchParams = Promise<{
  periode?: string;
  tanggalMulai?: string;
  tanggalSelesai?: string;
}>;

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function ReportTable({
  title,
  headers,
  rows,
}: {
  title: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                {headers.map((header) => (
                  <th key={header} className="px-3 py-2 font-medium">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((row, index) => (
                  <tr key={index} className="border-b last:border-0">
                    {row.map((cell, cellIndex) => (
                      <td key={cellIndex} className="px-3 py-2">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={headers.length}
                    className="px-3 py-8 text-center text-muted-foreground"
                  >
                    Tidak ada data pada filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export default async function LaporanPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await getServerSession();
  if (!session?.user) redirect('/dashboard');
  const access = await getReportAccessForUser(session.user.id);
  if (!access.canRead) redirect('/dashboard');

  const params = await searchParams;
  const periode = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.periode ?? '')
    ? params.periode!
    : getCurrentPeriod();
  const defaultStart = `${periode}-01`;
  const lastDay = new Date(Number(periode.slice(0, 4)), Number(periode.slice(5, 7)), 0).getDate();
  const defaultEnd = `${periode}-${String(lastDay).padStart(2, '0')}`;
  const tanggalMulai = isValidDate(params.tanggalMulai ?? '') ? params.tanggalMulai! : defaultStart;
  const tanggalSelesai =
    isValidDate(params.tanggalSelesai ?? '') && params.tanggalSelesai! >= tanggalMulai
      ? params.tanggalSelesai!
      : defaultEnd;

  const reports = await getReports({ periode, tanggalMulai, tanggalSelesai }, access);

  const reportApprovalHistory = session.user.role === UserRole.BENDAHARA
    ? await db
        .select({
          id: permintaanPersetujuan.id,
          payload: permintaanPersetujuan.payload,
          status: permintaanPersetujuan.status,
          createdAt: permintaanPersetujuan.createdAt,
          diputuskanPada: permintaanPersetujuan.diputuskanPada,
          alasan: permintaanPersetujuan.alasan,
        })
        .from(permintaanPersetujuan)
        .where(and(
          eq(permintaanPersetujuan.jenis, 'laporan_keuangan_bulanan'),
          eq(permintaanPersetujuan.diajukanOleh, session.user.id)
        ))
        .orderBy(desc(permintaanPersetujuan.createdAt))
        .limit(12)
    : [];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Laporan</h1>
        <p className="text-muted-foreground">
          Ringkasan pendapatan, tunggakan, pembayaran, pelanggan, setoran petugas, pengangkutan, dan
          penyuluhan.
        </p>
      </div>

      {session.user.role === UserRole.BENDAHARA && (
        <Card>
          <CardHeader><CardTitle>Pengesahan Laporan Keuangan Bulanan</CardTitle></CardHeader>
          <CardContent><LaporanPengesahanForm defaultPeriod={periode} /></CardContent>
        </Card>
      )}

      {session.user.role === UserRole.BENDAHARA && reportApprovalHistory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Riwayat Pengesahan Laporan</CardTitle>
            <CardDescription>12 pengajuan laporan keuangan terbaru milik akun ini.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="divide-y">
              {reportApprovalHistory.map((item) => {
                let reportPeriod = 'Periode tidak diketahui';
                try {
                  const payload = JSON.parse(item.payload) as { periode?: unknown };
                  if (typeof payload.periode === 'string') reportPeriod = payload.periode;
                } catch {
                  reportPeriod = 'Snapshot tidak valid';
                }
                const label = item.status === PermintaanPersetujuanStatus.MENUNGGU
                  ? 'Menunggu persetujuan'
                  : item.status === PermintaanPersetujuanStatus.DISETUJUI
                    ? 'Disahkan'
                    : 'Ditolak';
                return (
                  <div key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                    <div>
                      <p className="font-medium">Laporan {reportPeriod}</p>
                      <p className="text-xs text-muted-foreground">
                        Diajukan {formatWIBDateOnly(item.createdAt)}
                        {item.diputuskanPada ? ` · Diputuskan ${formatWIBDateOnly(item.diputuskanPada)}` : ''}
                      </p>
                      {item.alasan && <p className="mt-1 text-sm text-muted-foreground">{item.alasan}</p>}
                    </div>
                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{label}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Periode Laporan</CardTitle>
        </CardHeader>
        <CardContent>
          <form method="GET" className="grid gap-4 sm:grid-cols-4">
            <label className="space-y-2 text-sm">
              Periode tagihan
              <input
                name="periode"
                type="month"
                required
                defaultValue={periode}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <label className="space-y-2 text-sm">
              Tanggal pembayaran/setoran mulai
              <input
                name="tanggalMulai"
                type="date"
                required
                defaultValue={tanggalMulai}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <label className="space-y-2 text-sm">
              Sampai tanggal
              <input
                name="tanggalSelesai"
                type="date"
                required
                defaultValue={tanggalSelesai}
                min={tanggalMulai}
                className="h-10 w-full rounded-md border bg-background px-3"
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
              >
                Terapkan Filter
              </button>
            </div>
          </form>
          <LaporanExportActions
            periode={periode}
            tanggalMulai={tanggalMulai}
            tanggalSelesai={tanggalSelesai}
          />
        </CardContent>
      </Card>

      <ReportTable
        title="FR-LAP-01 · Pendapatan per wilayah dan kategori"
        headers={[
          'Periode',
          'Wilayah',
          'Kategori',
          'Tagihan terbit',
          'Realisasi alokasi',
          'Realisasi (%)',
        ]}
        rows={reports.revenue.map((r) => [
          r.periode,
          r.wilayah,
          r.kategori,
          formatRupiah(BigInt(r.totalTagihan)),
          formatRupiah(BigInt(r.realisasi)),
          `${r.persentase.toFixed(2)}%`,
        ])}
      />

      <ReportTable
        title="FR-LAP-02 · Tunggakan berdasarkan umur dan wilayah"
        headers={['Wilayah', 'Umur tunggakan (hari)', 'Jumlah tagihan', 'Sisa tunggakan']}
        rows={reports.arrears.map((r) => [
          r.wilayah,
          r.bucket,
          r.jumlah,
          formatRupiah(BigInt(r.sisa)),
        ])}
      />

      <ReportTable
        title="FR-LAP-03 · Pembayaran per tanggal dan metode"
        headers={['Tanggal (WIB)', 'Metode', 'Transaksi', 'Pendapatan kas']}
        rows={reports.payments.map((r) => [
          r.tanggal,
          r.metode,
          r.jumlah,
          formatRupiah(BigInt(r.total)),
        ])}
      />

      <ReportTable
        title="FR-LAP-03 · Pembayaran bulanan per metode"
        headers={['Bulan (WIB)', 'Metode', 'Transaksi', 'Pendapatan kas']}
        rows={reports.monthlyPayments.map((r) => [
          r.bulan,
          r.metode,
          r.jumlah,
          formatRupiah(BigInt(r.total)),
        ])}
      />

      <ReportTable
        title="FR-LAP-04 · Pelanggan per wilayah, kategori, dan status"
        headers={['Wilayah', 'Kategori', 'Status', 'Jumlah pelanggan']}
        rows={reports.customers.map((r) => [r.wilayah, r.kategori, r.status, r.jumlah])}
      />

      <ReportTable
        title="FR-LAP-05 · Setoran dan penagihan per petugas"
        headers={['Petugas', 'Periode', 'Jumlah setoran', 'Nominal tercatat', 'Nominal disetor']}
        rows={reports.deposits.map((r) => [
          r.petugas ?? 'Tidak diketahui',
          r.periode,
          r.jumlahSetoran,
          formatRupiah(BigInt(r.nominalSetoran)),
          formatRupiah(BigInt(r.nominalDisetor)),
        ])}
      />

      <ReportTable
        title="FR-LAP-05 · Tunggakan dalam penagihan per petugas"
        headers={['Petugas', 'Kasus aktif', 'Total nominal tunggakan']}
        rows={reports.collections.map((r) => [
          r.petugas ?? 'Belum ditugaskan',
          r.jumlahKasus,
          formatRupiah(BigInt(r.totalTertagih)),
        ])}
      />

      <ReportTable
        title="FR-LAP-06 · Operasional pengangkutan"
        headers={[
          'Wilayah',
          'Bulan (WIB)',
          'Jadwal',
          'Selesai',
          'Sebagian',
          'Batal',
          'Realisasi (%)',
          'Foto',
        ]}
        rows={reports.operations.map((r) => [
          r.wilayah,
          r.bulan,
          r.jumlahJadwal,
          r.jumlahSelesai,
          r.jumlahSebagian,
          r.jumlahBatal,
          r.persentaseRealisasi,
          r.jumlahDokumentasi,
        ])}
      />

      <ReportTable
        title="FR-LAP-06 · Kegiatan penyuluhan"
        headers={['Bulan (WIB)', 'Status', 'Kegiatan', 'Selesai', 'Peserta tercatat', 'Foto']}
        rows={reports.education.map((r) => [
          r.bulan,
          r.status,
          r.jumlahKegiatan,
          r.jumlahSelesai,
          r.jumlahPeserta,
          r.jumlahDokumentasi,
        ])}
      />

      <p className="text-xs text-muted-foreground">
        Realisasi dihitung dari alokasi pembayaran aktif tanpa alokasi yang telah dibalik.
        Pendapatan kas dihitung berdasarkan waktu pembayaran dalam WIB. Tunggakan hanya mencakup
        tagihan terbit/sebagian yang telah melewati jatuh tempo.
      </p>
    </div>
  );
}
