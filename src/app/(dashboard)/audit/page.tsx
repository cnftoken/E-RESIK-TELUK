import { Search } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getServerSession } from '@/lib/auth-server';
import { formatWIB } from '@/lib/wib';
import { canViewAudit } from '@/server/auth/page-access';
import { listAuditLogs } from '@/server/services/audit';

const PAGE_SIZE = 25;

export default async function AuditPage(searchParams: Promise<{ page?: string; search?: string }>) {
  const session = await getServerSession();
  if (!session?.user || !canViewAudit(session.user)) {
    redirect('/dashboard');
  }

  const { page = '1', search = '' } = await searchParams;
  const currentPage = Math.max(1, parseInt(page, 10) || 1);
  const { rows, total } = await listAuditLogs({ page: currentPage, pageSize: PAGE_SIZE, search });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    params.set('page', target.toString());
    if (search) params.set('search', search);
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
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filter</CardTitle>
        </CardHeader>
        <CardContent>
          <form method="GET" className="flex flex-col gap-3 md:flex-row md:items-end">
            <div className="flex-1">
              <Label htmlFor="search">Cari aksi atau entitas</Label>
              <Input
                id="search"
                name="search"
                defaultValue={search}
                placeholder="Contoh: pembayaran"
              />
            </div>
            <Button type="submit" className="btn btn-primary">
              <Search className="mr-2 size-4" />
              Cari
            </Button>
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
