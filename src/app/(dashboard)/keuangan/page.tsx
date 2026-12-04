import { and, count, desc, eq, inArray, sum } from 'drizzle-orm';
import { CalendarDays, Coins, Receipt, Wallet } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { db } from '@/db';
import { bukuKas, pengeluaranKeuangan, permintaanPersetujuan, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { BukuKasStatus, PermintaanPersetujuanStatus, UserRole } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatPeriod, formatWIBDateOnly, getCurrentPeriod, tanggalWib } from '@/lib/wib';
import { canAccessKeuangan, canWriteKeuangan } from '@/server/auth/page-access';

import { KeuanganExpenseForm } from './KeuanganExpenseForm';

interface KeuanganPageProps {
  searchParams: Promise<{ periode?: string }>;
}

function validPeriod(value: string | undefined): string {
  if (!value || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return getCurrentPeriod();
  return value;
}

export default async function KeuanganPage({ searchParams }: KeuanganPageProps) {
  const session = await getServerSession();
  if (!session?.user || !canAccessKeuangan(session.user)) redirect('/dashboard');

  const params = await searchParams;
  const periode = validPeriod(params.periode);
  const [summary, salarySummary, operationalSummary] = await Promise.all([
    db
      .select({ total: sum(pengeluaranKeuangan.nominal), jumlah: count() })
      .from(pengeluaranKeuangan)
      .where(eq(pengeluaranKeuangan.periode, periode)),
    db
      .select({ total: sum(pengeluaranKeuangan.nominal) })
      .from(pengeluaranKeuangan)
      .where(and(eq(pengeluaranKeuangan.periode, periode), eq(pengeluaranKeuangan.jenis, 'gaji'))),
    db
      .select({ total: sum(pengeluaranKeuangan.nominal) })
      .from(pengeluaranKeuangan)
      .where(
        and(eq(pengeluaranKeuangan.periode, periode), eq(pengeluaranKeuangan.jenis, 'operasional'))
      ),
  ]);

  const [cashBooks, entries, ownRequests] = await Promise.all([
    db
      .select({ id: bukuKas.id, periode: bukuKas.periode, status: bukuKas.status })
      .from(bukuKas)
      .where(
        and(
          eq(bukuKas.periode, periode),
          inArray(bukuKas.status, [BukuKasStatus.DRAFT, BukuKasStatus.DIBUKA_KEMBALI])
        )
      ),
    db
      .select({
        id: pengeluaranKeuangan.id,
        jenis: pengeluaranKeuangan.jenis,
        kategori: pengeluaranKeuangan.kategori,
        tanggal: pengeluaranKeuangan.tanggal,
        penerima: pengeluaranKeuangan.penerima,
        nominal: pengeluaranKeuangan.nominal,
        nomorBukti: pengeluaranKeuangan.nomorBukti,
        keterangan: pengeluaranKeuangan.keterangan,
        dicatatPada: pengeluaranKeuangan.dicatatPada,
        pencatat: users.name,
      })
      .from(pengeluaranKeuangan)
      .innerJoin(users, eq(pengeluaranKeuangan.dicatatOleh, users.id))
      .where(eq(pengeluaranKeuangan.periode, periode))
      .orderBy(desc(pengeluaranKeuangan.tanggal), desc(pengeluaranKeuangan.dicatatPada))
      .limit(100),
    session.user.role === UserRole.BENDAHARA
      ? db
          .select({
            id: permintaanPersetujuan.id,
            status: permintaanPersetujuan.status,
            createdAt: permintaanPersetujuan.createdAt,
            diputuskanPada: permintaanPersetujuan.diputuskanPada,
            alasan: permintaanPersetujuan.alasan,
            payload: permintaanPersetujuan.payload,
          })
          .from(permintaanPersetujuan)
          .where(
            and(
              eq(permintaanPersetujuan.jenis, 'pengeluaran_keuangan'),
              eq(permintaanPersetujuan.diajukanOleh, session.user.id)
            )
          )
          .orderBy(desc(permintaanPersetujuan.createdAt))
          .limit(20)
      : Promise.resolve([]),
  ]);

  const total = BigInt(summary[0]?.total ?? '0');
  const totalGaji = BigInt(salarySummary[0]?.total ?? '0');
  const totalOperasional = BigInt(operationalSummary[0]?.total ?? '0');
  const defaultDate = periode === getCurrentPeriod() ? tanggalWib(new Date()) : periode + '-01';

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Keuangan</h1>
          <p className="text-muted-foreground">
            Pengeluaran operasional, gaji bulanan, honor, dan transaksi lainnya.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <form method="GET" className="flex items-center gap-2">
            <CalendarDays className="size-4 text-muted-foreground" />
            <input
              type="month"
              name="periode"
              aria-label="Pilih periode keuangan"
              defaultValue={periode}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            />
            <button
              type="submit"
              className="h-10 rounded-md border px-3 text-sm font-medium hover:bg-accent"
            >
              Tampilkan
            </button>
          </form>
          <Link
            href="/kas"
            className="inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-accent"
          >
            Buku Kas
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription>Total Pengeluaran</CardDescription>
            <Wallet className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatRupiah(total)}</p>
            <p className="text-xs text-muted-foreground">{formatPeriod(periode)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription>Gaji dan Honor</CardDescription>
            <Coins className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatRupiah(totalGaji)}</p>
            <p className="text-xs text-muted-foreground">Pembayaran per penerima</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription>Operasional</CardDescription>
            <Receipt className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatRupiah(totalOperasional)}</p>
            <p className="text-xs text-muted-foreground">Biaya kegiatan rutin</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription>Jumlah Transaksi</CardDescription>
            <Receipt className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{summary[0]?.jumlah ?? 0}</p>
            <p className="text-xs text-muted-foreground">Pengeluaran pada periode ini</p>
          </CardContent>
        </Card>
      </div>

      {canWriteKeuangan(session.user) ? (
        <KeuanganExpenseForm cashBooks={cashBooks} selectedPeriod={periode} defaultDate={defaultDate} />
      ) : (
        <Card><CardHeader><CardTitle>Mode pengawasan Ketua</CardTitle><CardDescription>Ketua dapat memeriksa rincian seluruh pengeluaran dan bukti pencatatan. Pencatatan maupun perubahan transaksi tetap menjadi tanggung jawab Bendahara.</CardDescription></CardHeader></Card>
      )}

      {session.user.role === UserRole.BENDAHARA && (
        <Card>
          <CardHeader>
            <CardTitle>Pengajuan Persetujuan Saya</CardTitle>
            <CardDescription>Riwayat pengeluaran yang memerlukan keputusan Ketua.</CardDescription>
          </CardHeader>
          <CardContent>
            {ownRequests.length === 0 ? (
              <p className="py-5 text-center text-sm text-muted-foreground">Belum ada pengajuan persetujuan.</p>
            ) : (
              <div className="divide-y">
                {ownRequests.map((request) => {
                  let nominal = 'Nominal tidak tersedia';
                  try {
                    const payload = JSON.parse(request.payload) as { nominal?: unknown };
                    if (typeof payload.nominal === 'string' && /^\d+$/.test(payload.nominal)) {
                      nominal = formatRupiah(BigInt(payload.nominal));
                    }
                  } catch {
                    nominal = 'Data pengajuan tidak valid';
                  }
                  const statusLabel =
                    request.status === PermintaanPersetujuanStatus.MENUNGGU
                      ? 'Menunggu persetujuan'
                      : request.status === PermintaanPersetujuanStatus.DISETUJUI
                        ? 'Disetujui'
                        : 'Ditolak';
                  return (
                    <div key={request.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                      <div>
                        <p className="font-medium">{nominal}</p>
                        <p className="text-xs text-muted-foreground">
                          Diajukan {formatWIBDateOnly(request.createdAt)}
                          {request.diputuskanPada ? ` · Diputuskan ${formatWIBDateOnly(request.diputuskanPada)}` : ''}
                        </p>
                        {request.alasan && <p className="mt-1 text-sm text-muted-foreground">{request.alasan}</p>}
                      </div>
                      <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{statusLabel}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Riwayat Pengeluaran</CardTitle>
          <CardDescription>
            {formatPeriod(periode)} · {entries.length} transaksi ditampilkan (maksimal 100 terbaru).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {entries.length === 0 ? (
            <div className="rounded-lg border border-dashed py-10 text-center">
              <Receipt className="mx-auto mb-3 size-8 text-muted-foreground" />
              <p className="font-medium">Belum ada pengeluaran</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Catatan pengeluaran periode ini akan muncul di sini.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="p-3 font-medium">Tanggal</th>
                    <th className="p-3 font-medium">Jenis / Kategori</th>
                    <th className="p-3 font-medium">Penerima / Keterangan</th>
                    <th className="p-3 text-right font-medium">Nominal</th>
                    <th className="p-3 font-medium">Bukti</th>
                    <th className="p-3 font-medium">Pencatat</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={entry.id} className="border-b last:border-0">
                      <td className="p-3 whitespace-nowrap">{formatWIBDateOnly(entry.tanggal)}</td>
                      <td className="p-3">
                        <p className="font-medium capitalize">{entry.jenis}</p>
                        <p className="text-xs text-muted-foreground">{entry.kategori}</p>
                      </td>
                      <td className="max-w-xs p-3">
                        {entry.penerima && <p className="font-medium">{entry.penerima}</p>}
                        <p className="text-muted-foreground">{entry.keterangan}</p>
                      </td>
                      <td className="p-3 text-right font-mono font-semibold whitespace-nowrap text-red-600">
                        {formatRupiah(entry.nominal)}
                      </td>
                      <td className="p-3">{entry.nomorBukti || '—'}</td>
                      <td className="p-3">{entry.pencatat}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
