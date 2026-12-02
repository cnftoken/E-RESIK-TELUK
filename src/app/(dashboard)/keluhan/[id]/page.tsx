import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { db } from '@/db';
import { users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { KeluhanStatus, UserRole } from '@/lib/domain';
import { STATUS_LABELS } from '@/lib/domain/labels';
import { formatWIB } from '@/lib/wib';
import { processKeluhanAction } from '@/server/actions/keluhan';
import { canProcessKeluhan } from '@/server/auth/page-access';
import { getKeluhan } from '@/server/services/keluhan';
import { getPelangganIdForUser } from '@/server/services/portal-warga';

export default async function KeluhanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession();
  if (!session?.user) {
    redirect('/login');
  }

  const isWarga = session.user.role === UserRole.WARGA;
  if (!isWarga && !canProcessKeluhan(session.user)) {
    redirect('/dashboard');
  }

  const { id } = await params;
  const wilayahId =
    session.user.role === UserRole.SEKSI_OPERASIONAL
      ? (session.user.wilayahId ?? undefined)
      : undefined;
  if (session.user.role === UserRole.SEKSI_OPERASIONAL && !wilayahId) {
    redirect('/dashboard');
  }
  const [row, userList] = await Promise.all([
    getKeluhan(id, wilayahId),
    isWarga ? Promise.resolve([]) : db.select({ id: users.id, name: users.name }).from(users),
  ]);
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

  return (
    <div className="space-y-6">
      <Link href="/keluhan" className="text-sm text-primary hover:underline">
        ← Kembali ke daftar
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
                  defaultValue={row.status}
                  className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {Object.values(KeluhanStatus).map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s] ?? s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm" htmlFor="ditanganiOleh">
                  Ditangani Oleh *
                </label>
                <select
                  id="ditanganiOleh"
                  name="ditanganiOleh"
                  defaultValue={row.ditanganiOleh ?? ''}
                  required
                  className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="" disabled>
                    Pilih petugas
                  </option>
                  {userList.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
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
                className="mt-1 flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <Button type="submit" className="btn btn-primary">
              Simpan Penanganan
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
