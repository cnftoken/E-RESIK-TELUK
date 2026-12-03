import { and, desc, eq, inArray } from 'drizzle-orm';
import { ArrowLeft, AlertTriangle, Users, AlertCircle, XCircle } from 'lucide-react';
import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { db } from '@/db';
import { tunggakan, tunggakanTindakLanjut, tagihan, pelanggan, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { Permission, TunggakanStatus, TagihanStatus, UserRole } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';
import { userHasPermission } from '@/server/auth/access';
import { addTunggakanFollowUp } from '@/server/actions/tunggakan';
import { canViewTunggakan } from '@/server/auth/page-access';

interface TunggakanDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function TunggakanDetailPage({ params }: TunggakanDetailPageProps) {
  const session = await getServerSession();
  if (!session?.user) {
    redirect('/login');
  }

  if (!canViewTunggakan(session.user)) {
    redirect('/dashboard');
  }
  const wilayahId =
    session.user.role === UserRole.SEKSI_IURAN ? (session.user.wilayahId ?? undefined) : undefined;
  if (session.user.role === UserRole.SEKSI_IURAN && !wilayahId) {
    redirect('/dashboard');
  }

  const { id } = await params;

  const tunggakanResult = await db
    .select({
      id: tunggakan.id,
      nomorTunggakan: tunggakan.nomorTunggakan,
      pelangganId: tunggakan.pelangganId,
      tagihanIds: tunggakan.tagihanIds,
      totalNominal: tunggakan.totalNominal,
      status: tunggakan.status,
      ditagihOleh: tunggakan.ditagihOleh,
      ditagihPada: tunggakan.ditagihPada,
      lunasPada: tunggakan.lunasPada,
      catatan: tunggakan.catatan,
      pelangganNama: pelanggan.nama,
      pelangganKode: pelanggan.nomorPelanggan,
      pelangganAlamat: pelanggan.alamat,
      pelangganRt: pelanggan.rt,
      pelangganRw: pelanggan.rw,
      pelangganNoTelp: pelanggan.noTelp,
      petugasNama: users.name,
    })
    .from(tunggakan)
    .leftJoin(pelanggan, eq(tunggakan.pelangganId, pelanggan.id))
    .leftJoin(users, eq(tunggakan.ditagihOleh, users.id))
    .where(and(eq(tunggakan.id, id), wilayahId ? eq(pelanggan.wilayahId, wilayahId) : undefined))
    .limit(1);

  if (tunggakanResult.length === 0) {
    notFound();
  }

  const t = tunggakanResult[0];

  const followUps = await db
    .select({
      id: tunggakanTindakLanjut.id,
      tanggal: tunggakanTindakLanjut.tanggal,
      hasil: tunggakanTindakLanjut.hasil,
      catatan: tunggakanTindakLanjut.catatan,
      petugasNama: users.name,
    })
    .from(tunggakanTindakLanjut)
    .leftJoin(users, eq(tunggakanTindakLanjut.petugasId, users.id))
    .where(eq(tunggakanTindakLanjut.tunggakanId, id))
    .orderBy(desc(tunggakanTindakLanjut.tanggal), desc(tunggakanTindakLanjut.createdAt));

  const tagihanIds = t.tagihanIds as string[];
  const tagihanResult =
    tagihanIds.length > 0
      ? await db
          .select({
            id: tagihan.id,
            nomorTagihan: tagihan.nomorTagihan,
            periode: tagihan.periode,
            nominal: tagihan.nominal,
            dibayar: tagihan.dibayar,
            status: tagihan.status,
            jatuhTempo: tagihan.jatuhTempo,
          })
          .from(tagihan)
          .where(inArray(tagihan.id, tagihanIds))
          .orderBy(tagihan.jatuhTempo)
      : [];

  const canStartPenagihan =
    userHasPermission(session.user, Permission.TUNGGAKAN_PROSES) &&
    t.status === TunggakanStatus.TERBUKA;
  const canFollowUp =
    userHasPermission(session.user, Permission.TUNGGAKAN_PROSES) &&
    (t.status === TunggakanStatus.TERBUKA || t.status === TunggakanStatus.DALAM_PENAGIHAN);
  const canCancel =
    userHasPermission(session.user, Permission.TUNGGAKAN_BATALKAN) &&
    t.status !== TunggakanStatus.LUNAS &&
    t.status !== TunggakanStatus.DIBATALKAN;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/tunggakan" className="btn btn-ghost">
          <ArrowLeft className="mr-1 size-4" />
          Kembali
        </Link>
        <div className="flex-1">
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
            <AlertTriangle className="size-6 text-red-600" />
            {t.nomorTunggakan}
          </h1>
          <p className="text-muted-foreground">
            Tunggakan pelanggan: {t.pelangganNama} ({t.pelangganKode})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant={
              t.status === TunggakanStatus.TERBUKA
                ? 'destructive'
                : t.status === TunggakanStatus.DALAM_PENAGIHAN
                  ? 'secondary'
                  : t.status === TunggakanStatus.LUNAS
                    ? 'default'
                    : 'outline'
            }
          >
            {t.status}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Tunggakan
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold text-red-600">
              {formatRupiah(t.totalNominal)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Tagihan Terkait
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold">{tagihanResult.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Ditagih Pada
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold">
              {t.ditagihPada ? formatWIB(t.ditagihPada) : '-'}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Lunas Pada</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold">
              {t.lunasPada ? formatWIB(t.lunasPada) : '-'}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Informasi Pelanggan
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Nama</span>
              <span className="font-medium">{t.pelangganNama}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Kode Pelanggan</span>
              <span className="font-mono">{t.pelangganKode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Alamat</span>
              <span>
                {t.pelangganAlamat}, RT {t.pelangganRw}/{t.pelangganRt}
              </span>
            </div>
            {t.pelangganNoTelp && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">No. Telepon</span>
                <span>{t.pelangganNoTelp}</span>
              </div>
            )}
            {t.petugasNama && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Petugas Penagih</span>
                <span>{t.petugasNama}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Informasi Tunggakan
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Nomor Tunggakan</span>
              <span className="font-mono font-medium">{t.nomorTunggakan}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Nominal</span>
              <span className="font-mono font-medium text-red-600">
                {formatRupiah(t.totalNominal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Status</span>
              <span>{t.status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ditagih Pada</span>
              <span>{t.ditagihPada ? formatWIB(t.ditagihPada) : '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Lunas Pada</span>
              <span>{t.lunasPada ? formatWIB(t.lunasPada) : '-'}</span>
            </div>
            {t.catatan && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Catatan</span>
                <span>{t.catatan}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Detail Tagihan ({tagihanResult.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="max-h-96 space-y-2 overflow-y-auto">
            {tagihanResult.length === 0 ? (
              <p className="py-4 text-center text-muted-foreground">Tidak ada tagihan terkait</p>
            ) : (
              tagihanResult.map((tag) => {
                const sisa = tag.nominal - tag.dibayar;
                return (
                  <div
                    key={tag.id}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/tagihan/${tag.id}`}
                          className="font-mono text-primary hover:underline"
                        >
                          {tag.nomorTagihan}
                        </Link>
                        <Badge
                          variant={
                            tag.status === TagihanStatus.LUNAS
                              ? 'default'
                              : tag.status === TagihanStatus.SEBAGIAN
                                ? 'secondary'
                                : 'destructive'
                          }
                          className="text-xs"
                        >
                          {tag.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Periode: {tag.periode} • Jatuh tempo: {formatWIB(tag.jatuhTempo)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono font-medium">{formatRupiah(tag.nominal)}</p>
                      <p className="text-xs text-muted-foreground">
                        Dibayar: {formatRupiah(tag.dibayar)}
                      </p>
                      <p className="text-xs font-medium text-red-600">Sisa: {formatRupiah(sisa)}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Riwayat Tindak Lanjut Penagihan</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {followUps.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada catatan komunikasi atau kunjungan penagihan.
            </p>
          ) : (
            <ol className="space-y-4">
              {followUps.map((item) => (
                <li key={item.id} className="border-l-2 border-muted pl-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{item.hasil}</p>
                    <time className="text-xs text-muted-foreground">
                      {formatWIB(item.tanggal, 'dd MMM yyyy')}
                    </time>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{item.catatan}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Dicatat oleh {item.petugasNama ?? 'Petugas'}
                  </p>
                </li>
              ))}
            </ol>
          )}

          {canFollowUp && (
            <form action={addTunggakanFollowUp.bind(null, id)} className="space-y-3 border-t pt-4">
              <h3 className="font-medium">Catat Hasil Penagihan</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm">
                  Tanggal tindak lanjut
                  <input
                    type="date"
                    name="tanggal"
                    required
                    defaultValue={formatWIB(new Date(), 'yyyy-MM-dd')}
                    className="h-10 w-full rounded-md border border-input bg-background px-3"
                  />
                </label>
                <label className="space-y-1 text-sm">
                  Hasil komunikasi/kunjungan
                  <input
                    type="text"
                    name="hasil"
                    required
                    maxLength={80}
                    placeholder="Contoh: bertemu warga, tidak di rumah"
                    className="h-10 w-full rounded-md border border-input bg-background px-3"
                  />
                </label>
              </div>
              <label className="block space-y-1 text-sm">
                Catatan tindak lanjut
                <textarea
                  name="catatan"
                  required
                  minLength={1}
                  maxLength={2000}
                  rows={3}
                  placeholder="Tuliskan hasil pembicaraan, komitmen pembayaran, atau langkah berikutnya."
                  className="w-full rounded-md border border-input bg-background px-3 py-2"
                />
              </label>
              <div className="flex justify-end">
                <Button type="submit">Simpan Tindak Lanjut</Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {(canStartPenagihan || canCancel) && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm font-medium text-yellow-800">
              <AlertCircle className="size-4" />
              Tindakan
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-4">
            {canStartPenagihan && (
              <form action={`/api/tunggakan/${id}/penagihan`} method="POST">
                <Button type="submit" className="bg-yellow-600 text-white hover:bg-yellow-700">
                  <Users className="mr-2 size-4" />
                  Mulai Penagihan
                </Button>
              </form>
            )}
            {canCancel && (
              <form action={`/api/tunggakan/${id}/batalkan`} method="POST">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    name="alasan"
                    placeholder="Alasan pembatalan (wajib)"
                    required
                    className="flex h-10 w-80 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                  />
                  <Button type="submit" variant="destructive">
                    <XCircle className="mr-2 size-4" />
                    Batalkan Tunggakan
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
