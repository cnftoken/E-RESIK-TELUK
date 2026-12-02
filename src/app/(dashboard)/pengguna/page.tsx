import { Users, Plus, Search, MapPin } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DataTable } from '@/components/ui/server-data-table';
import { getServerSession } from '@/lib/auth-server';
import { PelangganStatus, UserRole } from '@/lib/domain';
import { formatWIB } from '@/lib/wib';
import { listPenggunaAction } from '@/server/actions/pengguna-list';
import { listPendingWargaRegistrationsAction } from '@/server/actions/registration';
import { canManageUsers } from '@/server/auth/page-access';
import { listAvailableResidentCustomers } from '@/server/services/pengguna-list';

import { LinkResidentCustomerForm } from './LinkResidentCustomerForm';
import { PenggunaStatusButton } from './PenggunaStatusButton';
import { ReviewWargaRegistrationButtons } from './ReviewWargaRegistrationButtons';

const PAGE_SIZE = 25;

export default async function PenggunaPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string }>;
}) {
  const session = await getServerSession();
  if (!session?.user || !canManageUsers(session.user)) {
    redirect('/dashboard');
  }

  const { page = '1', search = '' } = await searchParams;
  const currentPage = parseInt(page, 10);

  const [result, pendingRegistrations, availableCustomers] = await Promise.all([
    listPenggunaAction({
      page: currentPage,
      pageSize: PAGE_SIZE,
      search: search || undefined,
    }),
    listPendingWargaRegistrationsAction(),
    listAvailableResidentCustomers(),
  ]);

  if ('error' in result || 'error' in pendingRegistrations) {
    redirect('/dashboard');
  }

  const { rows: penggunaResult, total } = result;

  const columns = [
    {
      key: 'name',
      header: 'Nama',
      render: (row: (typeof penggunaResult)[0]) => (
        <div>
          <p className="font-medium">{row.name}</p>
          <p className="text-xs text-muted-foreground">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Peran',
      render: (row: (typeof penggunaResult)[0]) => <RoleBadge role={row.role} />,
    },
    {
      key: 'wilayah',
      header: 'Wilayah',
      render: (row: (typeof penggunaResult)[0]) => (
        <span className="text-sm">
          {row.wilayahNama ? (
            <>
              <MapPin className="mr-1 inline size-3" />
              {row.wilayahNama}
            </>
          ) : (
            <span className="text-muted-foreground">-</span>
          )}
        </span>
      ),
    },
    {
      key: 'phone',
      header: 'Telepon',
      render: (row: (typeof penggunaResult)[0]) => row.phone ?? '-',
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: (typeof penggunaResult)[0]) =>
        row.pendingRegistration ? (
          <span className="text-sm font-medium text-amber-700">Menunggu persetujuan</span>
        ) : (
          <StatusBadge isActive={row.isActive} />
        ),
    },
    {
      key: 'createdAt',
      header: 'Dibuat',
      render: (row: (typeof penggunaResult)[0]) =>
        formatWIB(new Date(row.createdAt), 'dd MMM yyyy HH:mm'),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (row: (typeof penggunaResult)[0]) => (
        <div className="flex items-center gap-2">
          {row.role === UserRole.WARGA && row.isActive && !row.pendingRegistration ? (
            row.pelangganId ? (
              <span className="text-xs text-muted-foreground">Pelanggan tertaut</span>
            ) : (
              <LinkResidentCustomerForm userId={row.id} customers={availableCustomers} />
            )
          ) : null}
          {row.id !== session.user.id && !row.pendingRegistration ? (
            <PenggunaStatusButton userId={row.id} isActive={row.isActive} />
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Manajemen Pengguna</h1>
          <p className="text-muted-foreground">Kelola akun dan permohonan pendaftaran warga</p>
        </div>
        <Link href="/invite" className="btn btn-primary">
          <Plus className="mr-2 size-4" />
          Undang Pengguna
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Permohonan Pendaftaran Warga ({pendingRegistrations.rows.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {pendingRegistrations.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Tidak ada permohonan yang menunggu.</p>
          ) : (
            <div className="divide-y">
              {pendingRegistrations.rows.map((request) => (
                <div
                  key={request.id}
                  className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 md:flex-row md:items-center md:justify-between"
                >
                  <div className="space-y-1">
                    <p className="font-medium">{request.name}</p>
                    <p className="text-sm text-muted-foreground">{request.email}</p>
                    <p className="text-sm">
                      Nomor pelanggan: {request.nomorPelanggan ?? 'Tidak dicantumkan'}
                      {request.namaPelanggan ? ` · ${request.namaPelanggan}` : ''}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Kategori: {request.kategoriNama ?? 'Tidak tersedia'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Diajukan {formatWIB(new Date(request.requestedAt), 'dd MMM yyyy HH:mm')}
                      {request.pelangganId && request.statusPelanggan !== PelangganStatus.AKTIF
                        ? ' · Pelanggan tidak aktif'
                        : ' · Menunggu verifikasi administrator'}
                    </p>
                  </div>
                  <ReviewWargaRegistrationButtons
                    requestId={request.id}
                    canApprove={
                      !request.pelangganId || request.statusPelanggan === PelangganStatus.AKTIF
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <form className="flex flex-col gap-4 md:flex-row md:items-end" method="GET">
            <div className="flex-1">
              <Label htmlFor="search" className="sr-only">
                Cari
              </Label>
              <Input
                id="search"
                name="search"
                placeholder="Cari nama, email, atau telepon..."
                defaultValue={search}
                className="max-w-xs"
              />
            </div>
            <Button type="submit" className="w-full md:w-auto">
              <Search className="mr-2 size-4" />
              Cari
            </Button>
            {search && (
              <a href="/pengguna" className="btn btn-outline w-full md:w-auto">
                Reset
              </a>
            )}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="size-5" />
            Daftar Pengguna ({total})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={columns}
            data={penggunaResult}
            keyExtractor={(row) => row.id}
            pagination={{
              page: currentPage,
              pageSize: PAGE_SIZE,
              total,
              getPageHref: (newPage) => {
                const params = new URLSearchParams();
                params.set('page', newPage.toString());
                if (search) params.set('search', search);
                return `/pengguna?${params.toString()}`;
              },
            }}
            emptyMessage="Belum ada pengguna"
          />
        </CardContent>
      </Card>
    </div>
  );
}

function RoleBadge({ role }: { role: UserRole }) {
  const labels: Record<UserRole, string> = {
    [UserRole.PELINDUNG]: 'Pelindung',
    [UserRole.KETUA]: 'Ketua',
    [UserRole.SEKRETARIS]: 'Sekretaris',
    [UserRole.BENDAHARA]: 'Bendahara',
    [UserRole.SEKSI_IURAN]: 'Seksi Iuran',
    [UserRole.SEKSI_OPERASIONAL]: 'Seksi Operasional',
    [UserRole.SEKSI_PENYULUHAN]: 'Seksi Penyuluhan',
    [UserRole.WARGA]: 'Warga',
  };
  return (
    <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
      {labels[role]}
    </span>
  );
}
function StatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}
    >
      {isActive ? 'Aktif' : 'Nonaktif'}
    </span>
  );
}
