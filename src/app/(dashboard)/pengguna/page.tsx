import { Users, Plus, Search, Edit, Eye, Shield, MapPin } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import { formatWIB } from '@/lib/wib';
import { listPenggunaAction } from '@/server/actions/pengguna-list';
import { canManageUsers } from '@/server/auth/page-access';

const PAGE_SIZE = 25;

export default async function PenggunaPage(
  searchParams: Promise<{ page?: string; search?: string }>
) {
  const session = await getServerSession();
  if (!session?.user || !canManageUsers(session.user)) {
    redirect('/dashboard');
  }

  const { page = '1', search = '' } = await searchParams;
  const currentPage = parseInt(page, 10);

  const result = await listPenggunaAction({
    page: currentPage,
    pageSize: PAGE_SIZE,
    search: search || undefined,
  });

  if ('error' in result) {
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
      render: (row: (typeof penggunaResult)[0]) => <RoleBadge role={row.role as UserRole} />,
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
      render: (row: (typeof penggunaResult)[0]) => <StatusBadge isActive={row.isActive} />,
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
          <Link
            href={`/pengguna/${row.id}`}
            className="btn btn-sm btn-ghost hover:text-primary"
            title="Lihat detail"
          >
            <Eye className="size-4" />
          </Link>
          <Link
            href={`/pengguna/${row.id}/edit`}
            className="btn btn-sm btn-ghost hover:text-primary"
            title="Edit"
          >
            <Edit className="size-4" />
          </Link>
          {row.id !== session.user.id && (
            <button
              className="btn btn-sm btn-ghost hover:text-destructive"
              title={row.isActive ? 'Nonaktifkan' : 'Aktifkan'}
            >
              <Shield className={`size-4 ${!row.isActive ? 'text-muted-foreground' : ''}`} />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Manajemen Pengguna</h1>
          <p className="text-muted-foreground">Kelola akun pengurus dan petugas</p>
        </div>
        <Link href="/pengguna/tambah" className="btn btn-primary">
          <Plus className="mr-2 size-4" />
          Tambah Pengguna
        </Link>
      </div>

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
                value={search}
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
              onPageChange: (newPage) => {
                const params = new URLSearchParams();
                params.set('page', newPage.toString());
                if (search) params.set('search', search);
                window.location.href = `/pengguna?${params.toString()}`;
              },
            }}
            emptyMessage="Belum ada pengguna"
          />
        </CardContent>
      </Card>
    </div>
  );
}

function RoleBadge({ role }: { role: string }) {
  const colors: Record<string, string> = {
    super_admin: 'bg-purple-100 text-purple-800',
    admin: 'bg-blue-100 text-blue-800',
    petugas: 'bg-green-100 text-green-800',
    warga: 'bg-gray-100 text-gray-800',
  };
  const labels: Record<string, string> = {
    super_admin: 'Super Admin',
    admin: 'Admin',
    petugas: 'Petugas',
    warga: 'Warga',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[role] || colors.warga}`}
    >
      {labels[role] || role}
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
