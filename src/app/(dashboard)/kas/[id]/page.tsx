import { and, desc, eq, inArray } from 'drizzle-orm';
import { ArrowLeft, BookOpen, Lock, Unlock, Plus } from 'lucide-react';
import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { db } from '@/db';
import { bukuKas, kasTransaksi, users, setoran } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { BukuKasStatus, SetoranStatus } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';
import {
  canViewBukuKas,
  canWriteKas,
  canClosePeriod,
  canReopenPeriod,
} from '@/server/auth/page-access';

interface KasDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function KasDetailPage({ params }: KasDetailPageProps) {
  const session = await getServerSession();
  if (!session?.user || !canViewBukuKas(session.user)) {
    redirect('/dashboard');
  }

  const { id } = await params;

  const bukuKasResult = await db
    .select({
      id: bukuKas.id,
      periode: bukuKas.periode,
      saldoAwal: bukuKas.saldoAwal,
      totalPemasukan: bukuKas.totalPemasukan,
      totalPengeluaran: bukuKas.totalPengeluaran,
      saldoAkhir: bukuKas.saldoAkhir,
      status: bukuKas.status,
      ditutupOleh: bukuKas.ditutupOleh,
      ditutupPada: bukuKas.ditutupPada,
      dibukaOleh: bukuKas.dibukaOleh,
      dibukaPada: bukuKas.dibukaPada,
      catatan: bukuKas.catatan,
    })
    .from(bukuKas)
    .where(eq(bukuKas.id, id))
    .limit(1);

  if (bukuKasResult.length === 0) {
    notFound();
  }

  const b = bukuKasResult[0];

  const transaksiResult = await db
    .select({
      id: kasTransaksi.id,
      jenis: kasTransaksi.jenis,
      nominal: kasTransaksi.nominal,
      keterangan: kasTransaksi.keterangan,
      referensiId: kasTransaksi.referensiId,
      referensiTipe: kasTransaksi.referensiTipe,
      dicatatOleh: kasTransaksi.dicatatOleh,
      dicatatPada: kasTransaksi.dicatatPada,
      petugasNama: users.name,
    })
    .from(kasTransaksi)
    .leftJoin(users, eq(kasTransaksi.dicatatOleh, users.id))
    .where(eq(kasTransaksi.bukuKasId, id))
    .orderBy(desc(kasTransaksi.dicatatPada));

  const setoranResult = await db
    .select({
      id: setoran.id,
      nomorSetoran: setoran.nomorSetoran,
      totalNominal: setoran.totalNominal,
      totalDisetor: setoran.totalDisetor,
      status: setoran.status,
      alasanSelisih: setoran.alasanSelisih,
      dicatatPada: setoran.disetorPada,
      petugasNama: users.name,
    })
    .from(setoran)
    .leftJoin(users, eq(setoran.petugasId, users.id))
    .where(
      and(
        eq(setoran.periode, b.periode),
        inArray(setoran.status, [SetoranStatus.DIVERIFIKASI, SetoranStatus.SELISIH])
      )
    )
    .orderBy(desc(setoran.disetorPada));

  const canClose =
    (b.status === BukuKasStatus.DRAFT || b.status === BukuKasStatus.DIBUKA_KEMBALI) &&
    canClosePeriod(session.user);
  const canReopen = b.status === BukuKasStatus.DITUTUP && canReopenPeriod(session.user);
  const canAddTransaksi =
    (b.status === BukuKasStatus.DRAFT || b.status === BukuKasStatus.DIBUKA_KEMBALI) &&
    canWriteKas(session.user);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/kas" className="btn btn-ghost">
          <ArrowLeft className="mr-1 size-4" />
          Kembali
        </Link>
        <div className="flex-1">
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
            <BookOpen className="size-6" />
            Buku Kas Periode {b.periode}
          </h1>
          <p className="text-muted-foreground">Kelola transaksi kas kelurahan</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant={
              b.status === BukuKasStatus.DRAFT
                ? 'secondary'
                : b.status === BukuKasStatus.DITUTUP
                  ? 'default'
                  : 'outline'
            }
          >
            {b.status}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Saldo Awal</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold">{formatRupiah(b.saldoAwal)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Pemasukan
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold text-green-600">
              {formatRupiah(b.totalPemasukan)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Pengeluaran
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold text-red-600">
              {formatRupiah(b.totalPengeluaran)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Saldo Akhir</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold">{formatRupiah(b.saldoAkhir)}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Setoran Terkonfirmasi ({setoranResult.length})
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {setoranResult.length === 0 ? (
                <p className="py-4 text-center text-muted-foreground">
                  Belum ada setoran terverifikasi untuk periode ini
                </p>
              ) : (
                setoranResult.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg border p-2 hover:bg-accent"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-medium">{s.nomorSetoran}</p>
                        <Badge
                          variant={s.status === SetoranStatus.SELISIH ? 'destructive' : 'secondary'}
                        >
                          {s.status === SetoranStatus.SELISIH ? 'Ada Selisih' : 'Sesuai'}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {s.petugasNama} • {formatWIB(s.dicatatPada)}
                      </p>
                      {s.status === SetoranStatus.SELISIH && (
                        <p className="mt-1 text-xs text-destructive">
                          Selisih{' '}
                          {formatRupiah(
                            s.totalDisetor !== null ? s.totalDisetor - s.totalNominal : 0n
                          )}
                          {s.alasanSelisih ? ` — ${s.alasanSelisih}` : ''}
                        </p>
                      )}
                    </div>
                    <span className="font-mono font-medium text-green-600">
                      {formatRupiah(s.totalDisetor ?? 0n)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Transaksi Manual ({transaksiResult.length})
              </CardTitle>
              {canAddTransaksi && (
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/kas/${id}/transaksi/tambah`}>
                    <Plus className="mr-1 size-4" />
                    Tambah
                  </Link>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="max-h-96 space-y-2 overflow-y-auto">
              {transaksiResult.length === 0 ? (
                <p className="py-4 text-center text-muted-foreground">Belum ada transaksi manual</p>
              ) : (
                transaksiResult.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={t.jenis === 'PEMASUKAN' ? 'default' : 'destructive'}
                          className="text-xs"
                        >
                          {t.jenis}
                        </Badge>
                        <p className="truncate font-medium">{t.keterangan}</p>
                      </div>
                      {t.referensiTipe && t.referensiId && (
                        <p className="text-xs text-muted-foreground">
                          Ref: {t.referensiTipe} - {t.referensiId}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {t.petugasNama} • {formatWIB(t.dicatatPada)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`font-mono font-medium ${t.jenis === 'PEMASUKAN' ? 'text-green-600' : 'text-red-600'}`}
                      >
                        {t.jenis === 'PEMASUKAN' ? '+' : '-'}
                        {formatRupiah(t.nominal)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {canClose && (
        <Card className="border-green-200 bg-green-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-green-800">
              <Lock className="size-4" />
              Tutup Buku Kas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-4 text-sm text-green-700">
              Menutup buku kas akan menghitung total pemasukan (termasuk setoran terverifikasi) dan
              pengeluaran, lalu mengunci buku kas untuk periode ini.
            </p>
            <form action={`/api/kas/${id}/tutup`} method="POST">
              <Button type="submit" className="bg-green-600 text-white hover:bg-green-700">
                <Lock className="mr-2 size-4" />
                Tutup Buku Kas
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {canReopen && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-yellow-800">
              <Unlock className="size-4" />
              Buka Kembali Buku Kas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-4 text-sm text-yellow-700">
              Membuka kembali buku kas akan mengubah status menjadi Dibuka Kembali. Anda dapat
              menambah transaksi setelah dibuka kembali.
            </p>
            <form action={`/api/kas/${id}/buka`} method="POST" className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="alasan-buka">Alasan pembukaan kembali *</Label>
                <Textarea
                  id="alasan-buka"
                  name="alasan"
                  minLength={5}
                  maxLength={1000}
                  rows={3}
                  required
                  placeholder="Jelaskan alasan buku kas perlu dibuka kembali."
                />
              </div>
              <Button
                type="submit"
                variant="default"
                className="bg-yellow-600 text-white hover:bg-yellow-700"
              >
                <Unlock className="mr-2 size-4" />
                Buka Kembali
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">Informasi</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Periode</span>
            <span>{b.periode}</span>
          </div>
          {b.ditutupPada && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ditutup Pada</span>
              <span>{formatWIB(b.ditutupPada)}</span>
            </div>
          )}
          {b.dibukaPada && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Dibuka Kembali Pada</span>
              <span>{formatWIB(b.dibukaPada)}</span>
            </div>
          )}
          {b.catatan && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Catatan</span>
              <span>{b.catatan}</span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
