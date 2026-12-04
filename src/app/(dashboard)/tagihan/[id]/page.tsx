import { and, eq, desc, or, sql } from 'drizzle-orm';
import { FileText, ArrowLeft, Download, RotateCcw, AlertTriangle, Play } from 'lucide-react';
import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { db } from '@/db';
import {
  tagihan,
  pelanggan,
  tarif,
  wilayah,
  users,
  pembayaran,
  pembayaranAlokasi,
} from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { Permission, TagihanStatus, StatusPembayaran, UserRole } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';
import { publishTagihanAction, cancelTagihanAction } from '@/server/actions/tagihan';
import { userHasPermission } from '@/server/auth/access';
import { canViewTagihan } from '@/server/auth/page-access';
import { getPelangganIdForUser } from '@/server/services/portal-warga';

async function handlePublish(formData: FormData): Promise<void> {
  await publishTagihanAction(formData);
}

async function handleCancel(formData: FormData): Promise<void> {
  await cancelTagihanAction(formData);
}

interface TagihanDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function TagihanDetailPage({ params }: TagihanDetailPageProps) {
  const session = await getServerSession();
  if (!session?.user) {
    redirect('/login');
  }
  const isResident = session.user.role === UserRole.WARGA;
  const residentPelangganId = isResident ? await getPelangganIdForUser(session.user.id) : null;
  const wilayahId =
    session.user.role === UserRole.SEKSI_IURAN ? (session.user.wilayahId ?? undefined) : undefined;
  if (isResident) {
    if (!residentPelangganId) notFound();
  } else if (
    !canViewTagihan(session.user) ||
    (session.user.role === UserRole.SEKSI_IURAN && !wilayahId)
  ) {
    redirect('/dashboard');
  }

  const { id } = await params;
  const conditions = [eq(tagihan.id, id)];
  if (residentPelangganId) {
    conditions.push(eq(tagihan.pelangganId, residentPelangganId));
  }
  if (wilayahId) {
    conditions.push(eq(pelanggan.wilayahId, wilayahId));
  }

  const tagihanResult = await db
    .select({
      id: tagihan.id,
      nomorTagihan: tagihan.nomorTagihan,
      pelangganId: tagihan.pelangganId,
      tarifId: tagihan.tarifId,
      periode: tagihan.periode,
      nominal: tagihan.nominal,
      dibayar: tagihan.dibayar,
      status: tagihan.status,
      jatuhTempo: tagihan.jatuhTempo,
      diterbitkanPada: tagihan.diterbitkanPada,
      dibatalkanPada: tagihan.dibatalkanPada,
      dibatalkanOleh: tagihan.dibatalkanOleh,
      alasanPembatalan: tagihan.alasanPembatalan,
      pelangganNama: pelanggan.nama,
      pelangganKode: pelanggan.nomorPelanggan,
      pelangganAlamat: pelanggan.alamat,
      pelangganRt: pelanggan.rt,
      pelangganRw: pelanggan.rw,
      pelangganNikEncrypted: pelanggan.nikEncrypted,
      pelangganWilayahId: pelanggan.wilayahId,
      tarifNama: tarif.nama,
      tarifKode: tarif.kode,
      wilayahNama: wilayah.nama,
      wilayahKode: wilayah.kode,
      dibatalkanOlehNama: users.name,
    })
    .from(tagihan)
    .leftJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
    .leftJoin(tarif, eq(tagihan.tarifId, tarif.id))
    .leftJoin(wilayah, eq(pelanggan.wilayahId, wilayah.id))
    .leftJoin(users, eq(tagihan.dibatalkanOleh, users.id))
    .where(and(...conditions))
    .limit(1);

  if (tagihanResult.length === 0) {
    notFound();
  }

  const t = tagihanResult[0];

  const sisaTagihan = t.nominal - t.dibayar;
  const canPublish = userHasPermission(session.user, Permission.TAGIHAN_TERBITKAN);
  const canCancel = userHasPermission(session.user, Permission.TAGIHAN_AJUKAN_BATAL);
  const canRecordPayment = userHasPermission(session.user, Permission.PEMBAYARAN_CATAT);

  const pembayaranResult = await db
    .select({
      id: pembayaran.id,
      nomorPembayaran: pembayaran.nomorPembayaran,
      nominal: sql<bigint>`COALESCE(${pembayaranAlokasi.nominal}, ${pembayaran.nominal})`,
      metode: pembayaran.metode,
      referensi: pembayaran.referensi,
      dicatatPada: pembayaran.dicatatPada,
      dicatatOlehNama: users.name,
      dibatalkanPada: pembayaran.dibatalkanPada,
    })
    .from(pembayaran)
    .leftJoin(pembayaranAlokasi, eq(pembayaranAlokasi.pembayaranId, pembayaran.id))
    .leftJoin(users, eq(pembayaran.dicatatOleh, users.id))
    .where(
      and(
        or(eq(pembayaranAlokasi.tagihanId, id), eq(pembayaran.tagihanId, id)),
        eq(pembayaran.status, StatusPembayaran.AKTIF)
      )
    )
    .orderBy(desc(pembayaran.dicatatPada));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/tagihan" className="btn btn-ghost">
          <ArrowLeft className="mr-1 size-4" />
          Kembali
        </Link>
        <div className="flex-1">
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
            <FileText className="size-6" />
            {t.nomorTagihan}
          </h1>
          <p className="text-muted-foreground">
            Periode: {t.periode} · {t.tarifNama}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/tagihan/${t.id}/kuitansi`} className="btn btn-outline">
            <Download className="mr-2 size-4" />
            Unduh Kuitansi
          </Link>
          {canPublish && t.status === TagihanStatus.DRAFT && (
            <form action={handlePublish} className="inline">
              <input type="hidden" name="id" value={t.id} />
              <Button type="submit" className="btn btn-primary">
                <Play className="mr-2 size-4" />
                Terbitkan
              </Button>
            </form>
          )}
          {canCancel && t.status === TagihanStatus.TERBIT && (
            <form action={handleCancel} className="inline">
              <input type="hidden" name="id" value={t.id} />
              <Input name="alasan" placeholder="Alasan pembatalan" className="w-48 text-xs" />
              <Button type="submit" className="btn btn-destructive btn-sm">
                <AlertTriangle className="mr-1 size-3" />
                Batalkan
              </Button>
            </form>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Informasi Tagihan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid gap-4 md:grid-cols-2">
              <div>
                <dt className="text-sm text-muted-foreground">Nomor Tagihan</dt>
                <dd className="font-mono font-medium">{t.nomorTagihan}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge status={t.status as TagihanStatus} />
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Periode</dt>
                <dd>{t.periode}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Jatuh Tempo</dt>
                <dd>{formatWIB(new Date(t.jatuhTempo), 'dd MMMM yyyy')}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Diterbitkan</dt>
                <dd>{formatWIB(new Date(t.diterbitkanPada), 'dd MMMM yyyy HH:mm')}</dd>
              </div>
              <div className="md:col-span-2">
                <dt className="text-sm text-muted-foreground">Tarif</dt>
                <dd className="font-medium">
                  {t.tarifNama} ({t.tarifKode})
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Nominal Tagihan</dt>
                <dd className="font-mono text-xl font-bold">{formatRupiah(t.nominal)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Sudah Dibayar</dt>
                <dd className="font-mono text-xl font-bold text-green-600">
                  {formatRupiah(t.dibayar)}
                </dd>
              </div>
              <div className="md:col-span-2">
                <dt className="text-sm text-muted-foreground">Sisa Tagihan</dt>
                <dd className="font-mono text-xl font-bold text-red-600">
                  {formatRupiah(sisaTagihan)}
                </dd>
              </div>
              {t.status === 'dibatalkan' && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 md:col-span-2">
                  <dt className="text-sm text-red-800">Dibatalkan</dt>
                  <dd className="text-red-800">
                    <p>
                      Pada:{' '}
                      {t.dibatalkanPada
                        ? formatWIB(new Date(t.dibatalkanPada), 'dd MMMM yyyy HH:mm')
                        : '-'}
                    </p>
                    <p>Oleh: {t.dibatalkanOlehNama || 'Sistem'}</p>
                    <p className="mt-2 whitespace-pre-wrap">{t.alasanPembatalan || '-'}</p>
                  </dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pelanggan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="space-y-4">
              <div>
                <dt className="text-sm text-muted-foreground">Nama</dt>
                <dd className="font-medium">{t.pelangganNama}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Kode Pelanggan</dt>
                <dd className="font-mono">{t.pelangganKode}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Wilayah</dt>
                <dd>
                  {t.wilayahNama} ({t.wilayahKode})
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Alamat</dt>
                <dd className="text-sm">
                  {t.pelangganAlamat} RT {t.pelangganRt} RW {t.pelangganRw}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">NIK</dt>
                <dd className="font-mono text-sm">{t.pelangganNikEncrypted ? '****' : '-'}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Riwayat Pembayaran
            {canRecordPayment && (t.status === 'terbit' || t.status === 'sebagian') && (
              <Link href={`/pembayaran/tambah?tagihan=${t.id}`} className="btn btn-sm btn-primary">
                <RotateCcw className="mr-2 size-4" />
                Catat Pembayaran
              </Link>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {pembayaranResult.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">Belum ada pembayaran</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="p-3 text-left font-medium">Nomor</th>
                    <th className="p-3 text-left font-medium">Tanggal</th>
                    <th className="p-3 text-right font-medium">Nominal</th>
                    <th className="p-3 text-left font-medium">Metode</th>
                    <th className="p-3 text-left font-medium">Referensi</th>
                    <th className="p-3 text-left font-medium">Dicatat Oleh</th>
                    <th className="p-3 text-left font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pembayaranResult.map((p) => (
                    <tr key={p.id} className="border-t">
                      <td className="p-3 font-mono">{p.nomorPembayaran}</td>
                      <td className="p-3">
                        {formatWIB(new Date(p.dicatatPada), 'dd MMM yyyy HH:mm')}
                      </td>
                      <td className="p-3 text-right font-mono">{formatRupiah(p.nominal)}</td>
                      <td className="p-3 capitalize">{p.metode.toLowerCase()}</td>
                      <td className="p-3">{p.referensi || '-'}</td>
                      <td className="p-3">{p.dicatatOlehNama || '-'}</td>
                      <td className="p-3">
                        {p.dibatalkanPada ? (
                          <Badge variant="destructive">Dibatalkan</Badge>
                        ) : (
                          <Badge variant="default">Valid</Badge>
                        )}
                      </td>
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

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    belum_bayar: 'bg-red-100 text-red-800',
    sebagian: 'bg-yellow-100 text-yellow-800',
    lunas: 'bg-green-100 text-green-800',
    dibatalkan: 'bg-slate-100 text-slate-800',
  };
  const labels: Record<string, string> = {
    belum_bayar: 'Belum Bayar',
    sebagian: 'Sebagian',
    lunas: 'Lunas',
    dibatalkan: 'Dibatalkan',
  };
  return (
    <Badge className={`${colors[status] || colors.belum_bayar} px-3 py-1 text-base`}>
      {labels[status] || status}
    </Badge>
  );
}
