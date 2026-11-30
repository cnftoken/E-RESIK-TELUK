import { eq, and, gte, isNull, lt } from 'drizzle-orm';
import { ArrowLeft, Calculator, Check } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { db } from '@/db';
import { pelanggan, pembayaran, nomorUrut, setoranDetail } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { PembayaranMetode, PelangganStatus } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB, getCurrentPeriod } from '@/lib/wib';
import { fromZonedTime } from 'date-fns-tz';

export default async function SetoranTambahPage(
  searchParams: Promise<{ pelanggan?: string; periode?: string }>
) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN', 'PETUGAS'].includes(session.user.role)) {
    redirect('/dashboard');
  }

  const { pelanggan: pelangganIdParam, periode: periodeParam } = await searchParams;

  const allPelanggan = await db
    .select({ id: pelanggan.id, nama: pelanggan.nama, nomorPelanggan: pelanggan.nomorPelanggan })
    .from(pelanggan)
    .where(eq(pelanggan.status, PelangganStatus.AKTIF))
    .orderBy(pelanggan.nama);

  interface OpenPayment {
    id: string;
    nomorPembayaran: string;
    nominal: bigint;
    metode: string;
    dicatatPada: Date;
  }

  let openPayments: OpenPayment[] = [];
  const selectedPeriode = periodeParam || getCurrentPeriod();
  const todayWIB = formatWIB(new Date(), 'yyyy-MM-dd');
  const dayStart = fromZonedTime(`${todayWIB}T00:00:00`, 'Asia/Jakarta');
  const nextDayStart = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

  if (pelangganIdParam) {
    const pelangganResult = await db
      .select({ id: pelanggan.id })
      .from(pelanggan)
      .where(eq(pelanggan.id, pelangganIdParam))
      .limit(1);

    if (pelangganResult.length > 0) {
      const paymentResult = await db
        .select({
          id: pembayaran.id,
          nomorPembayaran: pembayaran.nomorPembayaran,
          nominal: pembayaran.nominal,
          metode: pembayaran.metode,
          dicatatPada: pembayaran.dicatatPada,
        })
        .from(pembayaran)
        .where(
          and(
            eq(pembayaran.pelangganId, pelangganIdParam),
            eq(pembayaran.dicatatOleh, session.user.id),
            eq(pembayaran.metode, PembayaranMetode.TUNAI),
            isNull(pembayaran.dibatalkanPada),
            gte(pembayaran.dicatatPada, dayStart),
            lt(pembayaran.dicatatPada, nextDayStart)
          )
        )
        .orderBy(pembayaran.dicatatPada);

      const paymentWithSetoran = await db
        .select({
          pembayaranId: pembayaran.id,
          setoranDetailId: setoranDetail.id,
        })
        .from(pembayaran)
        .leftJoin(setoranDetail, eq(pembayaran.id, setoranDetail.pembayaranId))
        .where(eq(pembayaran.pelangganId, pelangganIdParam));

      const setoranDetailIds = new Set(
        paymentWithSetoran.filter((p) => p.setoranDetailId).map((p) => p.pembayaranId)
      );

      openPayments = paymentResult
        .filter((p) => !setoranDetailIds.has(p.id))
        .map((p) => ({
          id: p.id,
          nomorPembayaran: p.nomorPembayaran,
          nominal: p.nominal,
          metode: p.metode,
          dicatatPada: p.dicatatPada,
        }));
    }
  }

  const nextNomorUrutResult = await db
    .select({ lastNumber: nomorUrut.lastNumber })
    .from(nomorUrut)
    .where(
      and(eq(nomorUrut.prefix, 'STR'), eq(nomorUrut.periode, selectedPeriode.replace('-', '-')))
    )
    .limit(1);

  const nextNomorUrut = nextNomorUrutResult[0]?.lastNumber ?? 0;
  const nextNomor = `STR-${selectedPeriode.replace('-', '')}-${String(nextNomorUrut + 1).padStart(6, '0')}`;

  const totalNominal = openPayments.reduce((sum, p) => sum + p.nominal, 0n);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/setoran" className="btn btn-ghost">
          <ArrowLeft className="mr-1 size-4" />
          Kembali
        </Link>
        <div className="flex-1">
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
            <Calculator className="size-6" />
            Tambah Setoran
          </h1>
          <p className="text-muted-foreground">
            Buat setoran dari pembayaran tunai yang Anda catat
          </p>
        </div>
      </div>

      <form action="/api/setoran" method="POST" className="space-y-6" id="setoranForm">

        <Card>
          <CardHeader>
            <CardTitle>Informasi Setoran</CardTitle>
            <CardDescription>Isi data dasar setoran</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="nomorSetoran">Nomor Setoran</Label>
                <Input id="nomorSetoran" value={nextNomor} readOnly className="bg-muted" />
              </div>
              <div>
                <Label htmlFor="periode">Periode *</Label>
                <Input
                  id="periode"
                  name="periode"
                  type="month"
                  value={selectedPeriode}
                  required
                  onChange={(e) => {
                    window.location.href = `/setoran/tambah?periode=${e.target.value}${pelangganIdParam ? `&pelanggan=${pelangganIdParam}` : ''}`;
                  }}
                />
              </div>
              <div>
                <Label htmlFor="petugas">Petugas</Label>
                <Input id="petugas" value={session.user.name} readOnly className="bg-muted" />
              </div>
              <div>
                <Label htmlFor="totalDisetor">Jumlah uang fisik disetor (Rp) *</Label>
                <Input
                  id="totalDisetor"
                  name="totalDisetor"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  placeholder="Masukkan jumlah uang yang diserahkan"
                  required
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Isi jumlah uang tunai yang benar-benar diterima bendahara. Total tercatat dihitung dari pembayaran terpilih.
                </p>
              </div>
              <div>
                <Label htmlFor="dicatatPada">Tanggal Dicatat</Label>
                <Input
                  id="dicatatPadaDisplay"
                  value={formatWIB(new Date())}
                  readOnly
                  className="bg-muted"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="alasanSelisih">Alasan selisih (wajib jika jumlah berbeda)</Label>
              <textarea
                id="alasanSelisih"
                name="alasanSelisih"
                rows={2}
                maxLength={500}
                className="flex min-h-[64px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                placeholder="Contoh: uang kurang karena ..."
              />
            </div>
            <div>
              <Label htmlFor="catatan">Catatan (Opsional)</Label>
              <textarea
                id="catatan"
                name="catatan"
                rows={3}
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="Catatan tambahan untuk setoran ini..."
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Pembayaran yang Akan Disetor</CardTitle>
                <CardDescription>
                  Pembayaran tunai aktif hari ini yang belum disetor. Total tercatat: {formatRupiah(totalNominal)}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {openPayments.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground">
                {pelangganIdParam
                  ? 'Tidak ada pembayaran tunai aktif yang belum disetor untuk pelanggan ini.'
                  : 'Pilih pelanggan terlebih dahulu untuk melihat pembayaran yang tersedia.'}
              </div>
            ) : (
              <div className="max-h-96 space-y-2 overflow-y-auto">
                {openPayments.map((payment) => (
                  <label
                    key={payment.id}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-accent"
                  >
                    <input
                      type="checkbox"
                      name="pembayaranIds"
                      value={payment.id}
                      className="size-4 rounded border-gray-300 text-primary focus:ring-primary"
                      checked
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{payment.nomorPembayaran}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatWIB(payment.dicatatPada)} • {formatRupiah(payment.nominal)} •{' '}
                        {payment.metode}
                      </p>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pilih Pelanggan</CardTitle>
            <CardDescription>Filter pembayaran berdasarkan pelanggan (opsional)</CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              name="pelangganFilter"
              value={pelangganIdParam || ''}
              onValueChange={(value) => {
                window.location.href = `/setoran/tambah${value ? `?pelanggan=${value}` : ''}${periodeParam ? `&periode=${periodeParam}` : ''}`;
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Pilih pelanggan (opsional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Semua Pelanggan</SelectItem>
                {allPelanggan.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nomorPelanggan} - {p.nama}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-4 border-t pt-4">
          <Link href="/setoran" className="btn btn-secondary">
            Batal
          </Link>
          <Button type="submit" className="btn btn-primary">
            <Check className="mr-2 size-4" />
            Buat Setoran
          </Button>
        </div>
      </form>
    </div>
  );
}
