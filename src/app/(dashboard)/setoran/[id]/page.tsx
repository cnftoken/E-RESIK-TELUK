import { eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { FileText, ArrowLeft, Download, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { db } from '@/db';
import { setoran, setoranPembayaran, pembayaran, pelanggan, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { Permission, SetoranStatus, UserRole, hasPermission } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';

const petugasUser = alias(users, 'setoran_petugas');
const verifikatorUser = alias(users, 'setoran_verifikator');

interface SetoranDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function SetoranDetailPage({ params }: SetoranDetailPageProps) {
  const session = await getServerSession();
  if (!session?.user) {
    redirect('/login');
  }
  const role = session.user.role as UserRole;
  const canRead = hasPermission(role, Permission.SETORAN_BACA);
  const canSubmit = hasPermission(role, Permission.SETORAN_AJUHKAN);
  const canVerifyRole = hasPermission(role, Permission.SETORAN_VERIFIKASI);
  if (!canRead && !canSubmit && !canVerifyRole) {
    redirect('/dashboard');
  }

  const { id } = await params;

  const setoranResult = await db
    .select({
      id: setoran.id,
      nomorSetoran: setoran.nomorSetoran,
      petugasId: setoran.petugasId,
      periode: setoran.periode,
      totalNominal: setoran.totalNominal,
      totalDisetor: setoran.totalDisetor,
      alasanSelisih: setoran.alasanSelisih,
      status: setoran.status,
      disetorPada: setoran.disetorPada,
      diverifikasiPada: setoran.diverifikasiPada,
      diverifikasiOleh: setoran.diverifikasiOleh,
      catatan: setoran.catatan,
      petugasNama: petugasUser.name,
      verifikatorNama: verifikatorUser.name,
    })
    .from(setoran)
    .leftJoin(petugasUser, eq(setoran.petugasId, petugasUser.id))
    .leftJoin(verifikatorUser, eq(setoran.diverifikasiOleh, verifikatorUser.id))
    .where(eq(setoran.id, id))
    .limit(1);

  if (setoranResult.length === 0) {
    notFound();
  }

  const s = setoranResult[0];

  if (role === UserRole.SEKSI_IURAN && s.petugasId !== session.user.id) {
    redirect('/dashboard');
  }

  const detailResult = await db
    .select({
      id: setoranPembayaran.id,
      pembayaranId: setoranPembayaran.pembayaranId,
      nominal: setoranPembayaran.nominal,
      pembayaranNomor: pembayaran.nomorPembayaran,
      pembayaranNominal: pembayaran.nominal,
      pembayaranMetode: pembayaran.metode,
      pembayaranDicatatPada: pembayaran.dicatatPada,
      pelangganNama: pelanggan.nama,
      pelangganKode: pelanggan.nomorPelanggan,
    })
    .from(setoranPembayaran)
    .leftJoin(pembayaran, eq(setoranPembayaran.pembayaranId, pembayaran.id))
    .leftJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
    .where(eq(setoranPembayaran.setoranId, id))
    .orderBy(pembayaran.dicatatPada);

  const canVerify =
    canVerifyRole && s.petugasId !== session.user.id && s.status === SetoranStatus.DIAJUKAN;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/setoran" className="btn btn-ghost">
          <ArrowLeft className="mr-1 size-4" />
          Kembali
        </Link>
        <div className="flex-1">
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
            <FileText className="size-6" />
            {s.nomorSetoran}
          </h1>
          <p className="text-muted-foreground">
            Periode: {s.periode} • Disetor: {formatWIB(s.disetorPada)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant={
              s.status === SetoranStatus.DIAJUKAN
                ? 'secondary'
                : s.status === SetoranStatus.DIVERIFIKASI
                  ? 'default'
                  : s.status === SetoranStatus.SELISIH
                    ? 'outline'
                    : 'destructive'
            }
          >
            {s.status}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Informasi Setoran
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Nomor Setoran</span>
              <span className="font-mono font-medium">{s.nomorSetoran}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Periode</span>
              <span>{s.periode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Petugas</span>
              <span>{s.petugasNama}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Nominal</span>
              <span className="font-mono text-lg font-medium text-primary">
                {formatRupiah(s.totalNominal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Uang Disetor</span>
              <span className="font-mono font-medium">
                {s.totalDisetor === null ? 'Belum dicatat' : formatRupiah(s.totalDisetor)}
              </span>
            </div>
            {s.totalDisetor !== null && s.totalDisetor !== s.totalNominal && (
              <div className="flex justify-between font-semibold text-destructive">
                <span>Selisih (disetor - tercatat)</span>
                <span className="font-mono">{formatRupiah(s.totalDisetor - s.totalNominal)}</span>
              </div>
            )}
            {s.alasanSelisih && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                <p className="font-semibold">Alasan selisih</p>
                <p className="mt-1 whitespace-pre-wrap">{s.alasanSelisih}</p>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Disetor Pada</span>
              <span>{formatWIB(s.disetorPada)}</span>
            </div>
            {s.diverifikasiPada && (
              <>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Diverifikasi Pada</span>
                  <span>{formatWIB(s.diverifikasiPada)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Diverifikasi Oleh</span>
                  <span>{s.verifikatorNama || '-'}</span>
                </div>
              </>
            )}
            {s.catatan && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Catatan</span>
                <span>{s.catatan}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Detail Pembayaran ({detailResult.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-h-96 space-y-2 overflow-y-auto">
              {detailResult.map((detail) => (
                <div
                  key={detail.id}
                  className="flex items-center justify-between rounded-lg border p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{detail.pembayaranNomor}</p>
                    <p className="text-sm text-muted-foreground">
                      {detail.pelangganKode} - {detail.pelangganNama}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-medium">{formatRupiah(detail.nominal)}</p>
                    <p className="text-xs text-muted-foreground capitalize">
                      {detail.pembayaranMetode?.toLowerCase() || '-'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 border-t pt-4">
              <div className="flex justify-between text-lg font-bold">
                <span>Total</span>
                <span className="font-mono text-primary">{formatRupiah(s.totalNominal)}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {canVerify && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-yellow-800">
              <AlertCircle className="size-4" />
              Tindakan Verifikasi
            </CardTitle>
          </CardHeader>
          <CardContent className="flex gap-4">
            <form action={`/api/setoran/${id}/verifikasi`} method="POST">
              <Button type="submit" className="bg-green-600 text-white hover:bg-green-700">
                <CheckCircle className="mr-2 size-4" />
                Verifikasi Setoran
              </Button>
            </form>
            <form action={`/api/setoran/${id}/tolak`} method="POST">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  name="alasan"
                  placeholder="Catatan perbaikan yang diminta (wajib)"
                  required
                  className="flex h-10 w-64 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                />
                <Button type="submit" variant="destructive">
                  <XCircle className="mr-2 size-4" />
                  Minta Perbaikan
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {(canSubmit || canVerifyRole) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">Aksi</CardTitle>
          </CardHeader>
          <CardContent className="flex gap-4">
            <Button variant="outline" asChild>
              <Link href={`/api/setoran/${id}/cetak`} target="_blank">
                <Download className="mr-2 size-4" />
                Cetak Bukti Setoran
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
