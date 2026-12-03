import { eq, ilike, or, desc, count, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { Tag, Plus, Search } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { db } from '@/db';
import { tarif, kategori, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { Permission, TarifStatus } from '@/lib/domain';
import { STATUS_LABELS } from '@/lib/domain/labels';
import { userHasPermission } from '@/server/auth/access';
import { canViewTarif } from '@/server/auth/page-access';

import { TarifTable, type TarifRow } from './TarifTable';

const PAGE_SIZE = 25;

export default async function TarifPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string; status?: string }>;
}) {
  const session = await getServerSession();
  if (!session?.user || !canViewTarif(session.user)) {
    redirect('/dashboard');
  }

  const { page = '1', search = '', status = '' } = await searchParams;
  const currentPage = parseInt(page, 10);
  const offset = (currentPage - 1) * PAGE_SIZE;

  const conditions = [];
  if (search) {
    conditions.push(
      or(
        ilike(tarif.nama, `%${search}%`),
        ilike(tarif.kode, `%${search}%`),
        ilike(tarif.catatan ?? '', `%${search}%`)
      )
    );
  }
  if (status) {
    conditions.push(eq(tarif.status, status as TarifStatus));
  }
  const whereClause =
    conditions.length > 0
      ? conditions.reduce((acc, c) => (acc ? sql`${acc} AND ${c}` : c))
      : undefined;

  const proposer = alias(users, 'tarif_proposer');
  const approver = alias(users, 'tarif_approver');
  const [tarifResult, totalResult] = await Promise.all([
    db
      .select({
        id: tarif.id,
        kode: tarif.kode,
        nama: tarif.nama,
        kategoriNama: kategori.nama,
        nominal: tarif.nominal,
        status: tarif.status,
        berlakuMulai: tarif.berlakuMulai,
        berlakuSampai: tarif.berlakuSampai,
        proposerId: tarif.diusulkanOleh,
        proposerName: proposer.name,
        approverName: approver.name,
      })
      .from(tarif)
      .leftJoin(kategori, eq(tarif.kategoriId, kategori.id))
      .leftJoin(proposer, eq(tarif.diusulkanOleh, proposer.id))
      .leftJoin(approver, eq(tarif.approvedBy, approver.id))
      .where(whereClause)
      .orderBy(desc(tarif.createdAt))
      .limit(PAGE_SIZE)
      .offset(offset),
    db.select({ count: count() }).from(tarif).where(whereClause),
  ]);

  const total = totalResult[0]?.count ?? 0;
  const canEdit = userHasPermission(session.user, Permission.TARIFF_USUL);
  const canApprove = userHasPermission(session.user, Permission.TARIFF_SETUJUI);

  const rows: TarifRow[] = tarifResult.map((row) => ({
    id: row.id,
    kode: row.kode,
    nama: row.nama,
    kategoriNama: row.kategoriNama,
    pengusulId: row.proposerId,
    pengusulNama: row.proposerName,
    penyetujuNama: row.approverName,
    nominal: row.nominal.toString(),
    status: row.status,
    berlakuMulai: row.berlakuMulai.toISOString(),
    berlakuSampai: row.berlakuSampai ? row.berlakuSampai.toISOString() : null,
  }));

  const statusOptions = [
    { value: '', label: 'Semua Status' },
    ...Object.values(TarifStatus).map((value) => ({
      value,
      label: STATUS_LABELS[value] ?? value,
    })),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Manajemen Tarif</h1>
          <p className="text-muted-foreground">
            Kelola tarif retribusi per kategori dengan alur persetujuan
          </p>
        </div>
        {canEdit && (
          <Link href="/tarif/tambah" className="btn btn-primary">
            <Plus className="mr-2 size-4" />
            Usulkan Tarif Baru
          </Link>
        )}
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
                placeholder="Cari kode, nama, atau catatan..."
                defaultValue={search}
                className="max-w-xs"
              />
            </div>
            <div className="w-full md:w-56">
              <Label htmlFor="status" className="sr-only">
                Filter Status
              </Label>
              <select
                id="status"
                name="status"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none"
                defaultValue={status}
              >
                {statusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" className="w-full md:w-auto">
              <Search className="mr-2 size-4" />
              Filter
            </Button>
            {(search || status) && (
              <a href="/tarif" className="btn btn-outline w-full md:w-auto">
                Reset
              </a>
            )}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Tag className="size-5" />
            Daftar Tarif ({total})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <TarifTable
            rows={rows}
            total={total}
            currentPage={currentPage}
            pageSize={PAGE_SIZE}
            search={search}
            status={status}
            canEdit={canEdit}
            canApprove={canApprove}
            currentUserId={session.user.id}
          />
        </CardContent>
      </Card>
    </div>
  );
}
