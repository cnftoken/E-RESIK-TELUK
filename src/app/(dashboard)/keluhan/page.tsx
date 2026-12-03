import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerSession } from '@/lib/auth-server';
import { KeluhanKategori, KeluhanStatus, UserRole } from '@/lib/domain';
import { STATUS_LABELS } from '@/lib/domain/labels';
import { formatWIB } from '@/lib/wib';
import { listPelangganDropdownAction } from '@/server/actions/pelanggan-list';
import {
  canProcessKeluhan,
  getKeluhanCategories,
  getUserWilayahId,
  isFieldOfficer,
} from '@/server/auth/page-access';
import { listKeluhanAdmin, listKeluhanByPelanggan } from '@/server/services/keluhan';
import { getPelangganIdForUser } from '@/server/services/portal-warga';

import { KeluhanForm } from './KeluhanForm';

const PAGE_SIZE = 25;

export default async function KeluhanPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string; status?: string; kategori?: string }>;
}) {
  const session = await getServerSession();
  if (!session?.user) {
    redirect('/login');
  }

  if (session.user.role === UserRole.WARGA) {
    const pelangganId = await getPelangganIdForUser(session.user.id);
    if (!pelangganId) {
      return (
        <Card>
          <CardHeader>
            <CardTitle>Akun belum tertaut</CardTitle>
          </CardHeader>
          <CardContent>
            Hubungi Sekretaris Kelurahan Teluk agar akun Anda ditautkan ke data pelanggan.
          </CardContent>
        </Card>
      );
    }

    const keluhanWarga = await listKeluhanByPelanggan(pelangganId);
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Pengaduan Saya</h1>
          <p className="text-sm text-muted-foreground">
            Sampaikan kendala dan periksa status tindak lanjut pengaduan Anda.
          </p>
        </div>

        <KeluhanForm pelangganId={pelangganId} kategoriOptions={Object.values(KeluhanKategori)} />

        <Card>
          <CardHeader>
            <CardTitle>Riwayat Pengaduan</CardTitle>
          </CardHeader>
          <CardContent>
            {keluhanWarga.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">Belum ada pengaduan.</p>
            ) : (
              <ul className="divide-y">
                {keluhanWarga.map((row) => (
                  <li key={row.id} className="py-3">
                    <Link
                      href={`/keluhan/${row.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {row.nomorTiket} · {row.judul}
                    </Link>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {STATUS_LABELS[row.status] ?? row.status} ·{' '}
                      {formatWIB(row.createdAt, 'dd MMM yyyy HH:mm')}
                    </p>
                    {row.catatanPenanganan ? (
                      <p className="mt-2 text-sm whitespace-pre-wrap">
                        Tanggapan: {row.catatanPenanganan}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!canProcessKeluhan(session.user)) {
    redirect('/dashboard');
  }

  const { page = '1', search = '', status = '', kategori = '' } = await searchParams;
  const currentPage = Math.max(1, parseInt(page, 10) || 1);
  const statusFilter = status && Object.values(KeluhanStatus).includes(status as KeluhanStatus)
    ? (status as KeluhanStatus)
    : undefined;
  const allowedCategories = getKeluhanCategories(session.user);
  const kategoriFilter = allowedCategories.includes(kategori as KeluhanKategori)
    ? (kategori as KeluhanKategori)
    : undefined;

  const wilayahId = getUserWilayahId(session.user) ?? undefined;
  if (isFieldOfficer(session.user) && !wilayahId) {
    redirect('/dashboard');
  }

  const [{ rows, total }, pelangganResult] = await Promise.all([
    listKeluhanAdmin({
      page: currentPage,
      pageSize: PAGE_SIZE,
      search,
      status: statusFilter,
      wilayahId,
      kategori: allowedCategories,
      kategoriFilter,
    }),
    listPelangganDropdownAction(),
  ]);

  if ('error' in pelangganResult) {
    redirect('/dashboard');
  }

  const pelangganList = pelangganResult.pelanggan;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    params.set('page', target.toString());
    if (search) params.set('search', search);
    if (status) params.set('status', status);
    if (kategori) params.set('kategori', kategori);
    return `/keluhan?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Keluhan</h1>
        <p className="text-sm text-muted-foreground">
          Kelola keluhan warga. Nomor tiket berformat KLH-YYYY-NNNNNN dan mengikuti siklus status
          BR-23.
        </p>
      </div>

      <KeluhanForm pelanggan={pelangganList} kategoriOptions={allowedCategories} />

      <Card>
        <CardHeader>
          <CardTitle>Daftar Keluhan</CardTitle>
        </CardHeader>
        <CardContent>
          <form method="GET" className="mb-4 flex flex-col gap-3 md:flex-row md:items-end">
            <div className="flex-1">
              <label className="text-sm" htmlFor="search">
                Cari judul
              </label>
              <input
                id="search"
                name="search"
                defaultValue={search}
                className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-sm" htmlFor="kategori">Kategori</label>
              <select
                id="kategori"
                name="kategori"
                defaultValue={kategoriFilter ?? ''}
                className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Semua kategori</option>
                {allowedCategories.map((value) => (
                  <option key={value} value={value}>
                    {value === KeluhanKategori.TAGIHAN_PEMBAYARAN
                      ? 'Tagihan / Pembayaran'
                      : value === KeluhanKategori.PENGANGKUTAN_KEBERSIHAN
                        ? 'Pengangkutan / Kebersihan'
                        : 'Umum / Administrasi'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm" htmlFor="status">
                Status
              </label>
              <select
                id="status"
                name="status"
                defaultValue={status}
                className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Semua Status</option>
                {Object.values(KeluhanStatus).map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s] ?? s}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btn-primary h-10">
              Filter
            </button>
          </form>

          {rows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Belum ada keluhan yang cocok dengan filter ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-2 pr-4">Nomor Tiket</th>
                    <th className="py-2 pr-4">Judul</th>
                    <th className="py-2 pr-4">Kategori</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Dibuat</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-b last:border-0">
                      <td className="py-2 pr-4 font-mono text-xs">
                        <Link href={`/keluhan/${row.id}`} className="text-primary hover:underline">
                          {row.nomorTiket}
                        </Link>
                      </td>
                      <td className="py-2 pr-4">{row.judul}</td>
                      <td className="py-2 pr-4">{row.kategori}</td>
                      <td className="py-2 pr-4">{STATUS_LABELS[row.status] ?? row.status}</td>
                      <td className="py-2 pr-4 whitespace-nowrap">
                        {formatWIB(row.createdAt, 'dd MMM yyyy HH:mm')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              Halaman {currentPage} dari {totalPages} · {total} keluhan
            </span>
            <div className="flex gap-2">
              {currentPage > 1 ? (
                <Link href={pageHref(currentPage - 1)} className="btn btn-secondary btn-sm">
                  Sebelumnya
                </Link>
              ) : null}
              {currentPage < totalPages ? (
                <Link href={pageHref(currentPage + 1)} className="btn btn-secondary btn-sm">
                  Berikutnya
                </Link>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
