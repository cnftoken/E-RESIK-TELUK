import { and, desc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { Tag, ArrowLeft, Edit, CheckCircle, XCircle } from 'lucide-react';
import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { db } from '@/db';
import { auditLog, tarif, kategori, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { Permission, TarifStatus } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';
import { userHasPermission } from '@/server/auth/access';
import { canViewTarif } from '@/server/auth/page-access';

interface TarifDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}

export default async function TarifDetailPage({ params, searchParams }: TarifDetailPageProps) {
  const session = await getServerSession();
  if (!session?.user) {
    redirect('/login');
  }
  if (!canViewTarif(session.user)) {
    redirect('/dashboard');
  }

  const { id } = await params;
  const proposer = alias(users, 'tarif_proposer');
  const tarifResult = await db
    .select({
      id: tarif.id,
      kode: tarif.kode,
      nama: tarif.nama,
      kategoriId: tarif.kategoriId,
      nominal: tarif.nominal,
      status: tarif.status,
      berlakuMulai: tarif.berlakuMulai,
      berlakuSampai: tarif.berlakuSampai,
      approvedBy: tarif.approvedBy,
      approvedAt: tarif.approvedAt,
      proposerId: tarif.diusulkanOleh,
      proposerName: proposer.name,
      catatan: tarif.catatan,
      createdAt: tarif.createdAt,
      updatedAt: tarif.updatedAt,
      kategoriNama: kategori.nama,
      kategoriKode: kategori.kode,
      approvedByName: users.name,
    })
    .from(tarif)
    .leftJoin(kategori, eq(tarif.kategoriId, kategori.id))
    .leftJoin(proposer, eq(tarif.diusulkanOleh, proposer.id))
    .leftJoin(users, eq(tarif.approvedBy, users.id))
    .where(eq(tarif.id, id))
    .limit(1);

  if (tarifResult.length === 0) {
    notFound();
  }

  const t = tarifResult[0];
  const auditHistory = await db
    .select({
      action: auditLog.action,
      newData: auditLog.newData,
      createdAt: auditLog.createdAt,
      actorName: users.name,
    })
    .from(auditLog)
    .leftJoin(users, eq(auditLog.userId, users.id))
    .where(and(eq(auditLog.entity, 'tarif'), eq(auditLog.entityId, id)))
    .orderBy(desc(auditLog.createdAt))
    .limit(20);
  const { error } = await searchParams;

  const canEdit = userHasPermission(session.user, Permission.TARIFF_USUL);
  const canApprove = userHasPermission(session.user, Permission.TARIFF_SETUJUI);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/tarif" className="btn btn-ghost">
          <ArrowLeft className="mr-1 size-4" />
          Kembali
        </Link>
        <div className="flex-1">
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
            <Tag className="size-6" />
            {t.nama}
          </h1>
          <p className="text-muted-foreground">Kode: {t.kode}</p>
        </div>
        <div className="flex gap-2">
          {canEdit && (t.status === TarifStatus.DRAFT || t.status === TarifStatus.DITOLAK) && (
            <Link href={`/tarif/${t.id}/edit`} className="btn btn-outline">
              <Edit className="mr-2 size-4" />
              Edit
            </Link>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">Informasi Dasar</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="space-y-4">
              <div>
                <dt className="text-sm text-muted-foreground">Kategori</dt>
                <dd className="font-medium">
                  {t.kategoriNama} ({t.kategoriKode})
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Nominal</dt>
                <dd className="font-mono text-xl font-bold">{formatRupiah(t.nominal)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Status</dt>
                <dd>
                  <StatusBadge status={t.status as TarifStatus} />
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Berlaku Mulai</dt>
                <dd>{formatWIB(new Date(t.berlakuMulai), 'dd MMMM yyyy')}</dd>
              </div>
              {t.berlakuSampai && (
                <div>
                  <dt className="text-sm text-muted-foreground">Berlaku Sampai</dt>
                  <dd>{formatWIB(new Date(t.berlakuSampai), 'dd MMMM yyyy')}</dd>
                </div>
              )}
              {t.catatan && (
                <div>
                  <dt className="text-sm text-muted-foreground">Catatan</dt>
                  <dd className="whitespace-pre-wrap">{t.catatan}</dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">Persetujuan & Riwayat</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="space-y-4">
              <div>
                <dt className="text-sm text-muted-foreground">Diusulkan Oleh</dt>
                <dd>{t.proposerName ?? 'Pengusul historis tidak tercatat'}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Dibuat Pada</dt>
                <dd>{formatWIB(new Date(t.createdAt), 'dd MMMM yyyy HH:mm')}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Diperbarui Pada</dt>
                <dd>{formatWIB(new Date(t.updatedAt), 'dd MMMM yyyy HH:mm')}</dd>
              </div>
              {t.approvedAt && (
                <>
                  <div>
                    <dt className="text-sm text-muted-foreground">Diputuskan Oleh</dt>
                    <dd className="flex items-center gap-2">
                      <CheckCircle className="size-4 text-green-600" />
                      <span>{t.approvedByName || 'Sistem'}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-muted-foreground">Diputuskan Pada</dt>
                    <dd>{formatWIB(new Date(t.approvedAt), 'dd MMMM yyyy HH:mm')}</dd>
                  </div>
                </>
              )}
              {auditHistory.length > 0 && (
                <div className="border-t pt-4">
                  <h3 className="mb-3 text-sm font-semibold">Riwayat Perubahan</h3>
                  <ol className="space-y-3">
                    {auditHistory.map((entry, index) => {
                      const data = parseAuditData(entry.newData);
                      const labels: Record<string, string> = {
                        TARIF_CREATE: 'Usulan dibuat',
                        TARIF_UPDATE: 'Usulan diubah',
                        TARIF_SUBMIT: 'Usulan dikirim untuk persetujuan',
                        TARIF_APPROVE: 'Usulan disetujui',
                        TARIF_REJECT: 'Usulan ditolak',
                      };
                      return (
                        <li
                          key={`${entry.action}-${entry.createdAt.toISOString()}-${index}`}
                          className="rounded-md bg-muted/50 p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-medium">
                              {labels[entry.action] ?? entry.action}
                            </span>
                            <time className="text-xs text-muted-foreground">
                              {formatWIB(new Date(entry.createdAt), 'dd MMM yyyy HH:mm')}
                            </time>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {entry.actorName ?? 'Pengguna tidak tersedia'}
                          </p>
                          {typeof data.alasan === 'string' && (
                            <p className="mt-2 text-sm whitespace-pre-wrap">{data.alasan}</p>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {canEdit && (t.status === TarifStatus.DRAFT || t.status === TarifStatus.DITOLAK) && (
                <form action={`/api/tarif/${t.id}/ajukan`} method="POST" className="border-t pt-2">
                  <Button type="submit" className="btn-primary">
                    Ajukan Persetujuan
                  </Button>
                </form>
              )}
              {canApprove &&
                t.status === TarifStatus.MENUNGGU_PERSETUJUAN &&
                t.proposerId !== session.user.id && (
                  <div className="flex gap-2 border-t pt-2">
                    <form
                      action={`/api/tarif/${t.id}/setujui`}
                      method="POST"
                      className="flex flex-col gap-2"
                    >
                      <Input
                        name="alasan"
                        required
                        minLength={5}
                        maxLength={1000}
                        placeholder="Alasan persetujuan (wajib)"
                      />
                      <Button
                        type="submit"
                        variant="default"
                        className="bg-green-600 text-white hover:bg-green-700"
                      >
                        <CheckCircle className="mr-2 size-4" />
                        Setujui
                      </Button>
                    </form>
                    <form action={`/api/tarif/${t.id}/tolak`} method="POST" className="flex gap-2">
                      <Input name="alasan" required minLength={1} placeholder="Alasan penolakan" />
                      <Button type="submit" variant="destructive" className="btn-destructive">
                        <XCircle className="mr-2 size-4" />
                        Tolak
                      </Button>
                    </form>
                  </div>
                )}
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    draft: 'bg-gray-100 text-gray-800',
    menunggu_persetujuan: 'bg-yellow-100 text-yellow-800',
    disetujui: 'bg-green-100 text-green-800',
    ditolak: 'bg-red-100 text-red-800',
    tidak_aktif: 'bg-slate-100 text-slate-800',
  };
  const labels: Record<string, string> = {
    draft: 'Draft',
    menunggu_persetujuan: 'Menunggu Persetujuan',
    disetujui: 'Disetujui',
    ditolak: 'Ditolak',
    tidak_aktif: 'Tidak Aktif',
  };
  return (
    <Badge className={`${colors[status] || colors.draft} px-3 py-1 text-base`}>
      {labels[status] || status}
    </Badge>
  );
}

function parseAuditData(value: string | null): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
