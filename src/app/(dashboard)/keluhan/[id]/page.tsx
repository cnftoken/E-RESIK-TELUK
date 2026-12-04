import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerSession } from '@/lib/auth-server';
import { KeluhanKategori, KeluhanStatus, UserRole } from '@/lib/domain';
import { KELUHAN_KATEGORI_LABELS, STATUS_LABELS } from '@/lib/domain/labels';
import { formatWIB } from '@/lib/wib';
import { forwardKeluhanAction, processKeluhanAction } from '@/server/actions/keluhan';
import {
  canProcessKeluhan,
  getKeluhanCategories,
  getUserWilayahId,
  isFieldOfficer,
} from '@/server/auth/page-access';
import { getKeluhan } from '@/server/services/keluhan';
import { getPelangganIdForUser } from '@/server/services/portal-warga';

export default async function KeluhanDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getServerSession();
  if (!session?.user) {
    redirect('/login');
  }

  const isWarga = session.user.role === UserRole.WARGA;
  if (!isWarga && !canProcessKeluhan(session.user)) {
    redirect('/dashboard');
  }

  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const wilayahId = getUserWilayahId(session.user) ?? undefined;
  if (isFieldOfficer(session.user) && !wilayahId) {
    redirect('/dashboard');
  }
  const allowedCategories = isWarga
    ? Object.values(KeluhanKategori)
    : getKeluhanCategories(session.user);
  const row = await getKeluhan(id, wilayahId, allowedCategories);
  if (!row) {
    notFound();
  }
  if (isWarga) {
    const pelangganId = await getPelangganIdForUser(session.user.id);
    if (!pelangganId || row.pelangganId !== pelangganId) {
      notFound();
    }

    return (
      <div className="space-y-6">
        <Link href="/keluhan" className="text-sm text-primary hover:underline">
          ← Kembali ke pengaduan saya
        </Link>
        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-base">{row.nomorTiket}</span>
              {row.judul}
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal">
                {STATUS_LABELS[row.status] ?? row.status}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Kategori: {KELUHAN_KATEGORI_LABELS[row.kategori as KeluhanKategori]}
            </p>
            <p className="text-sm whitespace-pre-wrap">{row.deskripsi}</p>
            <p className="text-xs text-muted-foreground">
              Dibuat {formatWIB(row.createdAt, 'dd MMM yyyy HH:mm')}
            </p>
            {row.catatanPenanganan ? (
              <div className="rounded-md bg-muted/50 p-3 text-sm">
                <p className="mb-1 font-medium">Tanggapan Pengurus</p>
                <p className="whitespace-pre-wrap">{row.catatanPenanganan}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    );
  }

  const availableTransitions =
    row.status === KeluhanStatus.BARU
      ? [KeluhanStatus.DIPROSES, KeluhanStatus.DITOLAK]
      : [KeluhanStatus.DIPROSES, KeluhanStatus.SELESAI, KeluhanStatus.DITOLAK];

  return (
    <div className="space-y-6">
      <Link href="/keluhan" className="text-sm text-primary hover:underline">
        ← Kembali ke daftar
      </Link>

      {error ? (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error === 'reason'
            ? 'Catatan wajib diisi saat menyelesaikan atau menolak keluhan.'
            : error === 'forward'
              ? 'Keluhan tidak dapat diteruskan. Periksa kategori tujuan dan status tiket.'
              : error === 'process'
                ? 'Keluhan tidak dapat diproses. Periksa status dan kewenangan akun.'
                : 'Data penanganan tidak valid.'}
        </p>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-base">{row.nomorTiket}</span>
            {row.judul}
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal">
              {STATUS_LABELS[row.status] ?? row.status}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Kategori: {KELUHAN_KATEGORI_LABELS[row.kategori as KeluhanKategori]}
          </p>
          <p className="text-sm whitespace-pre-wrap">{row.deskripsi}</p>
          <p className="text-xs text-muted-foreground">
            Dibuat {formatWIB(row.createdAt, 'dd MMM yyyy HH:mm')}
          </p>

          {row.catatanPenanganan ? (
            <div className="rounded-md bg-muted/50 p-3 text-sm">
              <p className="mb-1 font-medium">Catatan Penanganan</p>
              <p className="whitespace-pre-wrap">{row.catatanPenanganan}</p>
            </div>
          ) : null}

          {row.status === KeluhanStatus.BARU || row.status === KeluhanStatus.DIPROSES ? (
            <form
              action={forwardKeluhanAction.bind(null, row.id)}
              className="space-y-3 border-t pt-4"
            >
              <div>
                <label className="text-sm" htmlFor="kategori">
                  Teruskan ke bagian lain
                </label>
                <select
                  id="kategori"
                  name="kategori"
                  required
                  defaultValue=""
                  className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="" disabled>
                    Pilih kategori tujuan
                  </option>
                  {Object.values(KeluhanKategori)
                    .filter((kategori) =>
                      session.user.role === UserRole.KETUA
                        ? kategori !== row.kategori
                        : !allowedCategories.includes(kategori)
                    )
                    .map((kategori) => (
                      <option key={kategori} value={kategori}>
                        {KELUHAN_KATEGORI_LABELS[kategori]}
                      </option>
                    ))}
                </select>
              </div>
              <Button type="submit" variant="outline">
                Teruskan Keluhan
              </Button>
            </form>
          ) : null}

          {row.status === KeluhanStatus.BARU || row.status === KeluhanStatus.DIPROSES ? (
            <form
              action={processKeluhanAction.bind(null, row.id)}
              className="space-y-3 border-t pt-4"
            >
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="text-sm" htmlFor="status">
                    Status Baru *
                  </label>
                  <select
                    id="status"
                    name="status"
                    defaultValue={availableTransitions[0]}
                    className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    {availableTransitions.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s] ?? s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <p className="text-sm text-muted-foreground">
                    Tindakan akan dicatat atas nama akun yang sedang masuk.
                  </p>
                </div>
              </div>
              <div>
                <label className="text-sm" htmlFor="catatanPenanganan">
                  Catatan Tanggapan
                </label>
                <textarea
                  id="catatanPenanganan"
                  name="catatanPenanganan"
                  rows={3}
                  required
                  className="mt-1 flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
              <Button type="submit" className="btn btn-primary">
                Simpan Penanganan
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
