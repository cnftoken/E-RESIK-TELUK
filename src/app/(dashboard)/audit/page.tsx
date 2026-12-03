import { Search } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getServerSession } from '@/lib/auth-server';
import { Permission, UserRole, hasPermission } from '@/lib/domain';
import { formatWIB } from '@/lib/wib';
import { canViewAudit } from '@/server/auth/page-access';
import { listAuditLogs } from '@/server/services/audit';

const PAGE_SIZE = 25;

interface AuditSearchParams {
  page?: string;
  search?: string;
  actor?: string;
  action?: string;
  entity?: string;
  from?: string;
  to?: string;
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<AuditSearchParams>;
}) {
  const session = await getServerSession();
  if (!session?.user || !canViewAudit(session.user)) {
    redirect('/dashboard');
  }

  const filters = await searchParams;
  const currentPage = Math.max(1, parseInt(filters.page ?? '1', 10) || 1);
  const { rows, total } = await listAuditLogs({
    page: currentPage,
    pageSize: PAGE_SIZE,
    search: filters.search,
    actor: filters.actor,
    action: filters.action,
    entity: filters.entity,
    from: filters.from,
    to: filters.to,
  });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const canExport = hasPermission(session.user.role as UserRole, Permission.AUDIT_EKSPOR);
  const exportParams = new URLSearchParams();
  for (const key of ['search', 'actor', 'action', 'entity', 'from', 'to'] as const) {
    const value = filters[key];
    if (value) exportParams.set(key, value);
  }
  const exportHref = `/api/audit/export?${exportParams.toString()}`;

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    params.set('page', target.toString());
    for (const key of ['search', 'actor', 'action', 'entity', 'from', 'to'] as const) {
      const value = filters[key];
      if (value) params.set(key, value);
    }
    return `/audit?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Audit Log</h1>
          <p className="text-sm text-muted-foreground">
            Catatan perubahan data keuangan dan operasional yang bersifat append-only.
          </p>
        </div>
        {canExport ? (
          <a href={exportHref} className="btn btn-outline">
            Ekspor CSV
          </a>
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filter</CardTitle>
        </CardHeader>
        <CardContent>
          <form method="GET" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <Label htmlFor="actor">Aktor</Label>
              <Input
                id="actor"
                name="actor"
                defaultValue={filters.actor}
                placeholder="Nama pengguna"
              />
            </div>
            <div>
              <Label htmlFor="action">Aksi</Label>
              <Input
                id="action"
                name="action"
                defaultValue={filters.action}
                placeholder="Jenis aksi"
              />
            </div>
            <div>
              <Label htmlFor="entity">Entitas</Label>
              <Input
                id="entity"
                name="entity"
                defaultValue={filters.entity}
                placeholder="Jenis entitas"
              />
            </div>
            <div>
              <Label htmlFor="from">Dari tanggal (WIB)</Label>
              <Input id="from" name="from" type="date" defaultValue={filters.from} />
            </div>
            <div>
              <Label htmlFor="to">Sampai tanggal (WIB)</Label>
              <Input id="to" name="to" type="date" defaultValue={filters.to} />
            </div>
            <div>
              <Label htmlFor="search">Pencarian aksi atau entitas</Label>
              <Input
                id="search"
                name="search"
                defaultValue={filters.search}
                placeholder="Kata kunci"
              />
            </div>
            <div className="flex items-end gap-2">
              <Button type="submit" className="btn btn-primary">
                <Search className="mr-2 size-4" />
                Terapkan filter
              </Button>
              <Link href="/audit" className="btn btn-outline">
                Reset
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Riwayat Audit</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Belum ada catatan audit yang cocok dengan filter ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-2 pr-4">Waktu</th>
                    <th className="py-2 pr-4">Pengguna</th>
                    <th className="py-2 pr-4">Aksi</th>
                    <th className="py-2 pr-4">Entitas</th>
                    <th className="py-2 pr-4">IP</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-b last:border-0">
                      <td className="py-2 pr-4 whitespace-nowrap">
                        {formatWIB(row.createdAt, 'dd MMM yyyy HH:mm')}
                      </td>
                      <td className="py-2 pr-4">{row.userName ?? '—'}</td>
                      <td className="py-2 pr-4 font-mono text-xs">{row.action}</td>
                      <td className="py-2 pr-4">
                        {row.entity}
                        {row.entityId ? ` (${row.entityId.slice(0, 8)})` : ''}
                      </td>
                      <td className="py-2 pr-4 font-mono text-xs">{row.ipAddress ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              Halaman {currentPage} dari {totalPages} · {total} catatan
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
