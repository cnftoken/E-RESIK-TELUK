import { fromZonedTime } from 'date-fns-tz';
import { eq, and, gte, isNull, lt } from 'drizzle-orm';
import { ArrowLeft, Calculator, Check } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { db } from '@/db';
import { pelanggan, pembayaran, nomorUrut, setoran, setoranPembayaran } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import {
  PembayaranMetode,
  Permission,
  PelangganStatus,
  UserRole,
  SetoranStatus,
  hasPermission,
} from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB, getCurrentPeriod } from '@/lib/wib';

import { SetoranCustomerFilter } from './customer-filter';

export default async function SetoranTambahPage({
  searchParams,
}: {
  searchParams: Promise<{ pelanggan?: string; periode?: string }>;
}) {
  const session = await getServerSession();
  if (!session?.user || !hasPermission(session.user.role as UserRole, Permission.SETORAN_AJUHKAN)) {
    redirect('/dashboard');
  }

  const { pelanggan: pelangganIdParam } = await searchParams;

  const allPelanggan = await db
    .select({ id: pelanggan.id, nama: pelanggan.nama, nomorPelanggan: pelanggan.nomorPelanggan })
    .from(pelanggan)
    .where(eq(pelanggan.status, PelangganStatus.AKTIF))
    .orderBy(pelanggan.nama);

  interface OpenPayment {
    id: string;
    nomorPembayaran: string;
    nomorPelanggan: string;
    pelangganNama: string;
    nominal: bigint;
    metode: string;
    dicatatPada: Date;
  }

  const selectedPeriode = getCurrentPeriod();
  const todayWIB = formatWIB(new Date(), 'yyyy-MM-dd');
  const dayStart = fromZonedTime(`${todayWIB}T00:00:00`, 'Asia/Jakarta');
  const nextDayStart = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

  const [activeDeposit] = await db
    .select({
      id: setoran.id,
      nomorSetoran: setoran.nomorSetoran,
      totalNominal: setoran.totalNominal,
    })
    .from(setoran)
    .where(
      and(
        eq(setoran.petugasId, session.user.id),
        eq(setoran.status, SetoranStatus.DIAJUKAN),
        isNull(setoran.totalDisetor),
        gte(setoran.disetorPada, dayStart),
        lt(setoran.disetorPada, nextDayStart)
      )
    )
    .limit(1);

  const paymentConditions = [
    eq(pembayaran.dicatatOleh, session.user.id),
    eq(pembayaran.metode, PembayaranMetode.TUNAI),
    isNull(pembayaran.dibatalkanPada),
    gte(pembayaran.dicatatPada, dayStart),
    lt(pembayaran.dicatatPada, nextDayStart),
    ...(pelangganIdParam ? [eq(pembayaran.pelangganId, pelangganIdParam)] : []),
  ];

  const paymentResult = await db
    .select({
      id: pembayaran.id,
      nomorPembayaran: pembayaran.nomorPembayaran,
      nomorPelanggan: pelanggan.nomorPelanggan,
      pelangganNama: pelanggan.nama,
      nominal: pembayaran.nominal,
      metode: pembayaran.metode,
      dicatatPada: pembayaran.dicatatPada,
    })
    .from(pembayaran)
    .innerJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
    .where(and(...paymentConditions))
    .orderBy(pembayaran.dicatatPada);

  const paymentWithSetoran = await db
    .select({
      pembayaranId: pembayaran.id,
      setoranPembayaranId: setoranPembayaran.id,
    })
    .from(pembayaran)
    .leftJoin(setoranPembayaran, eq(pembayaran.id, setoranPembayaran.pembayaranId))
    .where(and(...paymentConditions));

  const setoranPembayaranIds = new Set(
    paymentWithSetoran
      .filter((payment) => payment.setoranPembayaranId)
      .map((payment) => payment.pembayaranId)
  );

  const activeDepositPayments = activeDeposit
    ? await db
        .select({
          id: pembayaran.id,
          nomorPembayaran: pembayaran.nomorPembayaran,
          nomorPelanggan: pelanggan.nomorPelanggan,
          pelangganNama: pelanggan.nama,
          nominal: setoranPembayaran.nominal,
          metode: pembayaran.metode,
          dicatatPada: pembayaran.dicatatPada,
        })
        .from(setoranPembayaran)
        .innerJoin(pembayaran, eq(setoranPembayaran.pembayaranId, pembayaran.id))
        .innerJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
        .where(eq(setoranPembayaran.setoranId, activeDeposit.id))
        .orderBy(pembayaran.dicatatPada)
    : [];

  const openPayments: OpenPayment[] = activeDeposit
    ? activeDepositPayments
    : paymentResult
        .filter((payment) => !setoranPembayaranIds.has(payment.id))
        .map((payment) => ({
          id: payment.id,
          nomorPembayaran: payment.nomorPembayaran,
          nomorPelanggan: payment.nomorPelanggan,
          pelangganNama: payment.pelangganNama,
          nominal: payment.nominal,
          metode: payment.metode,
          dicatatPada: payment.dicatatPada,
        }));

  const nextNomorUrutResult = await db
    .select({ lastNumber: nomorUrut.lastNumber })
    .from(nomorUrut)
    .where(and(eq(nomorUrut.prefix, 'STR'), eq(nomorUrut.periode, selectedPeriode)))
    .limit(1);

  const nextNomorUrut = nextNomorUrutResult[0]?.lastNumber ?? 0;
  const nextNomor =
    activeDeposit?.nomorSetoran ??
    `STR-${selectedPeriode.replace('-', '')}-${String(nextNomorUrut + 1).padStart(6, '0')}`;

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
            Serahkan setoran harian dari pembayaran tunai yang telah dicatat petugas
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
                  readOnly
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
                  Isi jumlah uang tunai yang benar-benar diterima bendahara. Total tercatat dihitung
                  dari pembayaran terpilih.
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
                className="flex min-h-[64px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
                placeholder="Contoh: uang kurang karena ..."
              />
            </div>
            <div>
              <Label htmlFor="catatan">Catatan (Opsional)</Label>
              <textarea
                id="catatan"
                name="catatan"
                rows={3}
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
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
                  Pembayaran tunai aktif hari ini yang masuk ke setoran harian. Total tercatat:{' '}
                  {formatRupiah(totalNominal)}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {openPayments.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground">
                {pelangganIdParam
                  ? 'Tidak ada pembayaran tunai aktif hari ini yang belum disetor untuk pelanggan ini.'
                  : 'Tidak ada pembayaran tunai aktif hari ini yang belum disetor.'}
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
                        {payment.nomorPelanggan} - {payment.pelangganNama}
                      </p>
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
            <SetoranCustomerFilter customers={allPelanggan} selectedId={pelangganIdParam} />
          </CardContent>
        </Card>

        <div className="flex justify-end gap-4 border-t pt-4">
          <Link href="/setoran" className="btn btn-secondary">
            Batal
          </Link>
          <Button type="submit" className="btn btn-primary" disabled={openPayments.length === 0}>
            <Check className="mr-2 size-4" />
            Serahkan Setoran
          </Button>
        </div>
      </form>
    </div>
  );
}
