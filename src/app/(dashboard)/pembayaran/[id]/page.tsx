import { eq, and } from 'drizzle-orm';
import { FileText, ArrowLeft, Download, RotateCcw, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { db } from '@/db';
import { pembayaran, pelanggan, tagihan, users, pembayaranAlokasi, kreditLedger, pembayaranRekonsiliasi } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';

const dicatatOlehUser = users;
const dibatalkanOlehUser = users;

interface PembayaranDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function PembayaranDetailPage({ params }: PembayaranDetailPageProps) {
  const session = await getServerSession();
  if (!session?.user) {
    redirect('/login');
  }

  const { id } = await params;
  const pembayaranResult = await db
    .select({
      id: pembayaran.id,
      nomorPembayaran: pembayaran.nomorPembayaran,
      tagihanId: pembayaran.tagihanId,
      pelangganId: pembayaran.pelangganId,
      nominal: pembayaran.nominal,
      metode: pembayaran.metode,
      referensi: pembayaran.referensi,
      idempotencyKey: pembayaran.idempotencyKey,
      dicatatPada: pembayaran.dicatatPada,
      dibatalkanPada: pembayaran.dibatalkanPada,
      status: pembayaran.status,
      dibatalkanOleh: pembayaran.dibatalkanOleh,
      alasanPembatalan: pembayaran.alasanPembatalan,
      pelangganNama: pelanggan.nama,
      pelangganKode: pelanggan.nomorPelanggan,
      pelangganAlamat: pelanggan.alamat,
      pelangganRt: pelanggan.rt,
      pelangganRw: pelanggan.rw,
      tagihanNomor: tagihan.nomorTagihan,
      tagihanPeriode: tagihan.periode,
      dicatatOlehNama: dicatatOlehUser.name,
      dibatalkanOlehNama: dibatalkanOlehUser.name,
    })
    .from(pembayaran)
    .leftJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
    .leftJoin(tagihan, eq(pembayaran.tagihanId, tagihan.id))
    .leftJoin(users, eq(pembayaran.dicatatOleh, users.id))
    .leftJoin(dibatalkanOlehUser, eq(pembayaran.dibatalkanOleh, dibatalkanOlehUser.id))
    .where(eq(pembayaran.id, id))
    .limit(1);

  if (pembayaranResult.length === 0) {
    notFound();
  }

  const p = pembayaranResult[0];

  const allocations = await db.select({ tagihanId: pembayaranAlokasi.tagihanId, nomorTagihan: tagihan.nomorTagihan, periode: tagihan.periode, nominal: pembayaranAlokasi.nominal }).from(pembayaranAlokasi).innerJoin(tagihan, eq(pembayaranAlokasi.tagihanId, tagihan.id)).where(eq(pembayaranAlokasi.pembayaranId, id));
  const creditEntries = await db.select({ mutasi: kreditLedger.mutasi }).from(kreditLedger).where(eq(kreditLedger.pembayaranId, id));
  const creditBalance = creditEntries.reduce((sum, entry) => sum + entry.mutasi, 0n);
  const legacyReconciliation = await db.select({ id: pembayaranRekonsiliasi.id }).from(pembayaranRekonsiliasi).where(eq(pembayaranRekonsiliasi.pembayaranId, id)).limit(1);
  const requiresReconciliation = legacyReconciliation.length > 0;

  if (session.user.role === 'PETUGAS' && p.pelangganId !== session.user.id) {
    // Check if petugas recorded this payment
    const isRecorder = await db
      .select({ id: pembayaran.id })
      .from(pembayaran)
      .where(and(eq(pembayaran.id, id), eq(pembayaran.dicatatOleh, session.user.id)))
      .limit(1);
    if (isRecorder.length === 0) {
      redirect('/dashboard');
    }
  } else if (!['SUPER_ADMIN', 'ADMIN'].includes(session.user.role)) {
    redirect('/dashboard');
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/pembayaran" className="btn btn-ghost">
          <ArrowLeft className="mr-1 size-4" />
          Kembali
        </Link>
        <div className="flex-1">
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
            <FileText className="size-6" />
            {p.nomorPembayaran}
          </h1>
          <p className="text-muted-foreground">
            {p.metode === 'tunai' && (
              <span className="mr-2 rounded bg-green-100 px-2 py-0.5 text-xs text-green-800">
                Tunai
              </span>
            )}
            {p.metode === 'transfer' && (
              <span className="mr-2 rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-800">
                Transfer
              </span>
            )}
            {p.metode === 'qris' && (
              <span className="mr-2 rounded bg-purple-100 px-2 py-0.5 text-xs text-purple-800">
                QRIS
              </span>
            )}
            {p.dibatalkanPada && (
              <span className="rounded bg-red-100 px-2 py-0.5 text-xs text-red-800">
                Dibatalkan
              </span>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/pembayaran/${p.id}/kuitansi`} className="btn btn-outline">
            <Download className="mr-2 size-4" />
            Kuitansi
          </Link>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Informasi Pembayaran</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid gap-4 md:grid-cols-2">
              <div>
                <dt className="text-sm text-muted-foreground">Nomor Pembayaran</dt>
                <dd className="font-mono font-medium">{p.nomorPembayaran}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Idempotency Key</dt>
                <dd className="font-mono text-xs text-muted-foreground">{p.idempotencyKey}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Nominal</dt>
                <dd className="font-mono text-xl font-bold">{formatRupiah(p.nominal)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Metode</dt>
                <dd className="capitalize">{p.metode.toLowerCase()}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Referensi</dt>
                <dd>{p.referensi || '-'}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Tanggal Pencatatan</dt>
                <dd>{formatWIB(new Date(p.dicatatPada), 'dd MMMM yyyy HH:mm')} WIB</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Dicatat Oleh</dt>
                <dd>{p.dicatatOlehNama || '-'}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Status</dt>
                <dd>
                  {p.status === 'dibatalkan' ? (
                    <Badge variant="destructive">Dibatalkan</Badge>
                  ) : (
                    <Badge variant="default">Valid</Badge>
                  )}
                </dd>
              </div>
              {p.dibatalkanPada && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 md:col-span-2">
                  <dt className="text-sm text-red-800">Dibatalkan</dt>
                  <dd className="space-y-1 text-red-800">
                    <p>Pada: {formatWIB(new Date(p.dibatalkanPada!), 'dd MMMM yyyy HH:mm')}</p>
                    <p>Oleh: {p.dibatalkanOlehNama || 'Sistem'}</p>
                    <p className="mt-2 whitespace-pre-wrap">{p.alasanPembatalan || '-'}</p>
                  </dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pelanggan & Tagihan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="space-y-4">
              <div>
                <dt className="text-sm text-muted-foreground">Pelanggan</dt>
                <dd className="font-medium">{p.pelangganNama}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Kode Pelanggan</dt>
                <dd className="font-mono">{p.pelangganKode}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Alamat</dt>
                <dd className="text-sm">
                  {p.pelangganAlamat} RT {p.pelangganRt} RW {p.pelangganRw}
                </dd>
              </div>
              <div className="space-y-2">
                <dt className="text-sm text-muted-foreground">Alokasi Tagihan</dt>
                {allocations.length > 0 ? (
                  <ul className="space-y-2">
                    {allocations.map((allocation) => (
                      <li key={allocation.tagihanId} className="flex justify-between gap-3 text-sm">
                        <span className="font-mono">{allocation.nomorTagihan} ({allocation.periode})</span>
                        <span className="font-mono">{formatRupiah(allocation.nominal)}</span>
                      </li>
                    ))}
                  </ul>
                ) : p.tagihanNomor ? (
                  <p className="font-mono">{p.tagihanNomor} ({p.tagihanPeriode}) — data historis</p>
                ) : (
                  <p className="text-sm text-muted-foreground">Tidak dialokasikan ke tagihan.</p>
                )}
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Kredit Pelanggan dari Pembayaran Ini</dt>
                <dd className="font-mono">{formatRupiah(creditBalance)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      {requiresReconciliation && p.status === 'aktif' && (
        <Card className="border-amber-200 bg-amber-50"><CardContent className="pt-6 text-sm text-amber-900">Pembayaran historis belum memiliki rincian alokasi yang dapat diverifikasi. Rekonsiliasi manual diperlukan sebelum pembatalan.</CardContent></Card>
      )}

      {p.status === 'aktif' && !requiresReconciliation && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-yellow-800">
              <AlertCircle className="size-5" />
              Pembayaran ini dapat dibatalkan (reversal)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              action={`/api/pembayaran/${p.id}/batalkan`}
              method="POST"
              onSubmit={(e) => {
                e.preventDefault();
                const alasan = prompt('Alasan pembatalan (wajib):');
                if (!alasan) return;
                const input = document.createElement('input');
                input.type = 'hidden';
                input.name = 'alasan';
                input.value = alasan;
                e.currentTarget.appendChild(input);
                if (
                  confirm(
                    'Yakin ingin membatalkan pembayaran ini? Saldo tagihan akan dikembalikan.'
                  )
                ) {
                  e.currentTarget.submit();
                }
              }}
            >
              <Button type="submit" variant="destructive" className="w-full">
                <RotateCcw className="mr-2 size-4" />
                Batalkan Pembayaran (Reversal)
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
