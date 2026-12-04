import { and, asc, eq, inArray } from 'drizzle-orm';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { db } from '@/db';
import { permintaanPersetujuan, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { PermintaanPersetujuanStatus, Permission, UserRole } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIBDateOnly } from '@/lib/wib';
import { userHasPermission } from '@/server/auth/access';
import { ExpenseApprovalDecisionForm } from './ExpenseApprovalDecisionForm';

interface ExpensePayload {
  tanggal: string;
  jenis: 'operasional' | 'gaji' | 'lainnya';
  kategori: string;
  penerima: string | null;
  nominal: string;
  nomorBukti: string | null;
  keterangan: string;
  periode: string;
}

function parsePayload(value: string): ExpensePayload | null {
  try {
    const parsed = JSON.parse(value) as Partial<ExpensePayload>;
    if (
      typeof parsed.tanggal !== 'string' ||
      !['operasional', 'gaji', 'lainnya'].includes(parsed.jenis ?? '') ||
      typeof parsed.kategori !== 'string' ||
      typeof parsed.nominal !== 'string' ||
      !/^\d+$/.test(parsed.nominal) ||
      typeof parsed.periode !== 'string' ||
      typeof parsed.keterangan !== 'string'
    ) return null;
    return parsed as ExpensePayload;
  } catch {
    return null;
  }
}

export default async function PersetujuanPage() {
  const session = await getServerSession();
  if (
    !session?.user ||
    session.user.role !== UserRole.KETUA ||
    !userHasPermission(session.user, Permission.PERSETUJUAN_BACA)
  ) redirect('/dashboard');

  const requests = await db
    .select({
      id: permintaanPersetujuan.id,
      jenis: permintaanPersetujuan.jenis,
      payload: permintaanPersetujuan.payload,
      createdAt: permintaanPersetujuan.createdAt,
      applicantName: users.name,
    })
    .from(permintaanPersetujuan)
    .innerJoin(users, eq(permintaanPersetujuan.diajukanOleh, users.id))
    .where(and(
      inArray(permintaanPersetujuan.jenis, ['pengeluaran_keuangan', 'laporan_keuangan_bulanan', 'tagihan_batal']),
      eq(permintaanPersetujuan.status, PermintaanPersetujuanStatus.MENUNGGU)
    ))
    .orderBy(asc(permintaanPersetujuan.createdAt));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Persetujuan</h1>
        <p className="text-muted-foreground">
          Periksa pengajuan pengeluaran dan laporan keuangan bulanan sebelum mengambil keputusan.
        </p>
      </div>
      <div className="grid gap-4">
        {requests.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="font-medium">Tidak ada pengajuan menunggu</p>
              <p className="mt-1 text-sm text-muted-foreground">Pengajuan pengeluaran baru akan muncul di sini.</p>
            </CardContent>
          </Card>
        ) : requests.map((request) => {
          const isReport = request.jenis === 'laporan_keuangan_bulanan';
          const isTagihanCancellation = request.jenis === 'tagihan_batal';
          const payload = isReport || isTagihanCancellation ? null : parsePayload(request.payload);
          let cancellation: { tagihanId: string; nomorTagihan: string; pelangganNama: string; periode: string; nominal: string; alasan: string } | null = null;
          if (isTagihanCancellation) {
            try {
              const parsed = JSON.parse(request.payload);
              if (
                typeof parsed.tagihanId === 'string' &&
                typeof parsed.nomorTagihan === 'string' &&
                typeof parsed.pelangganNama === 'string' &&
                typeof parsed.periode === 'string' &&
                typeof parsed.nominal === 'string' && /^\d+$/.test(parsed.nominal) &&
                typeof parsed.alasan === 'string'
              ) cancellation = parsed;
            } catch {
              cancellation = null;
            }
          }
          let report: {
            periode: string;
            bukuKasId: string;
            saldoAwal: string;
            totalPemasukan: string;
            totalPengeluaran: string;
            saldoAkhir: string;
            expenseCount: number;
          } | null = null;
          if (isReport) {
            try {
              const parsed = JSON.parse(request.payload);
              if (
                typeof parsed.periode === 'string' &&
                typeof parsed.bukuKasId === 'string' &&
                typeof parsed.saldoAwal === 'string' && /^\d+$/.test(parsed.saldoAwal) &&
                typeof parsed.totalPemasukan === 'string' && /^\d+$/.test(parsed.totalPemasukan) &&
                typeof parsed.totalPengeluaran === 'string' && /^\d+$/.test(parsed.totalPengeluaran) &&
                typeof parsed.saldoAkhir === 'string' && /^\d+$/.test(parsed.saldoAkhir) &&
                typeof parsed.expenseCount === 'number'
              ) report = parsed;
            } catch {
              report = null;
            }
          }
          const valid = isReport ? report !== null : isTagihanCancellation ? cancellation !== null : payload !== null;
          return (
            <Card key={request.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle>
                      {isReport ? `Pengesahan Laporan Keuangan ${report?.periode ?? ''}` : isTagihanCancellation ? `Pembatalan Tagihan ${cancellation?.nomorTagihan ?? ''}` : payload?.kategori ?? 'Pengajuan tidak valid'}
                    </CardTitle>
                    <CardDescription>
                      {isReport ? 'Laporan bulanan' : isTagihanCancellation ? 'Permohonan pembatalan tagihan' : 'Pengajuan pengeluaran'} · Diajukan {formatWIBDateOnly(request.createdAt)} oleh {request.applicantName}
                    </CardDescription>
                  </div>
                  {payload && <p className="text-xl font-semibold">{formatRupiah(BigInt(payload.nominal))}</p>}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {!valid ? (
                  <p role="alert" className="text-sm text-destructive">
                    Snapshot pengajuan tidak valid. Pengajuan tidak dapat diputuskan melalui halaman ini.
                  </p>
                ) : isTagihanCancellation && cancellation ? (
                  <>
                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                      <div><dt className="text-muted-foreground">Nomor tagihan</dt><dd className="font-medium">{cancellation.nomorTagihan}</dd></div>
                      <div><dt className="text-muted-foreground">Pelanggan</dt><dd className="font-medium">{cancellation.pelangganNama}</dd></div>
                      <div><dt className="text-muted-foreground">Periode</dt><dd className="font-medium">{cancellation.periode}</dd></div>
                      <div><dt className="text-muted-foreground">Nominal</dt><dd className="font-semibold">{formatRupiah(BigInt(cancellation.nominal))}</dd></div>
                      <div className="sm:col-span-2"><dt className="text-muted-foreground">Alasan pengajuan</dt><dd className="font-medium">{cancellation.alasan}</dd></div>
                    </dl>
                    <Link href={`/tagihan/${cancellation.tagihanId}`} className="text-sm text-primary hover:underline">Lihat detail tagihan</Link>
                    <ExpenseApprovalDecisionForm requestId={request.id} submitLabel="Setujui Pembatalan Tagihan" />
                  </>
                ) : isReport && report ? (
                  <>
                    <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                      <div><dt className="text-muted-foreground">Saldo awal</dt><dd className="font-semibold">{formatRupiah(BigInt(report.saldoAwal))}</dd></div>
                      <div><dt className="text-muted-foreground">Total pemasukan</dt><dd className="font-semibold">{formatRupiah(BigInt(report.totalPemasukan))}</dd></div>
                      <div><dt className="text-muted-foreground">Total pengeluaran</dt><dd className="font-semibold">{formatRupiah(BigInt(report.totalPengeluaran))}</dd></div>
                      <div><dt className="text-muted-foreground">Saldo akhir</dt><dd className="font-semibold">{formatRupiah(BigInt(report.saldoAkhir))}</dd></div>
                      <div><dt className="text-muted-foreground">Transaksi pengeluaran</dt><dd className="font-semibold">{report.expenseCount}</dd></div>
                    </dl>
                    <Link href={`/kas/${report.bukuKasId}`} className="text-sm text-primary hover:underline">Lihat rincian buku kas dan transaksi</Link>
                    <ExpenseApprovalDecisionForm requestId={request.id} submitLabel="Sahkan Laporan" />
                  </>
                ) : payload ? (
                  <>
                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                      <div><dt className="text-muted-foreground">Periode</dt><dd className="font-medium">{payload.periode}</dd></div>
                      <div><dt className="text-muted-foreground">Tanggal transaksi</dt><dd className="font-medium">{payload.tanggal}</dd></div>
                      <div><dt className="text-muted-foreground">Jenis</dt><dd className="font-medium capitalize">{payload.jenis}</dd></div>
                      <div><dt className="text-muted-foreground">Penerima</dt><dd className="font-medium">{payload.penerima || '—'}</dd></div>
                      <div><dt className="text-muted-foreground">Nomor bukti</dt><dd className="font-medium">{payload.nomorBukti || '—'}</dd></div>
                      <div className="sm:col-span-2"><dt className="text-muted-foreground">Keterangan</dt><dd className="font-medium">{payload.keterangan}</dd></div>
                    </dl>
                    <ExpenseApprovalDecisionForm requestId={request.id} />
                  </>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
