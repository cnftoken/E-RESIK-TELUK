import { and, asc, eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { db } from '@/db';
import { permintaanPersetujuan, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { PermintaanPersetujuanStatus, Permission, UserRole } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIBDateOnly } from '@/lib/wib';
import { userHasPermission } from '@/server/auth/access';
import { decideExpenseApprovalAction } from '@/server/actions/keuangan';

interface ExpensePayload {
  tanggal: string;
  jenis: 'operasional' | 'gaji' | 'lainnya';
  kategori: string;
  penerima: string | null;
  nominal: string;
  nomorBukti: string | null;
  keterangan: string;
  periode: string;
}

function parsePayload(value: string): ExpensePayload | null {
  try {
    const parsed = JSON.parse(value) as Partial<ExpensePayload>;
    if (
      typeof parsed.tanggal !== 'string' ||
      !['operasional', 'gaji', 'lainnya'].includes(parsed.jenis ?? '') ||
      typeof parsed.kategori !== 'string' ||
      typeof parsed.nominal !== 'string' ||
      !/^\d+$/.test(parsed.nominal) ||
      typeof parsed.periode !== 'string' ||
      typeof parsed.keterangan !== 'string'
    ) return null;
    return parsed as ExpensePayload;
  } catch {
    return null;
  }
}

export default async function PersetujuanPage() {
  const session = await getServerSession();
  if (
    !session?.user ||
    session.user.role !== UserRole.KETUA ||
    !userHasPermission(session.user, Permission.PERSETUJUAN_BACA)
  ) redirect('/dashboard');

  const requests = await db
    .select({
      id: permintaanPersetujuan.id,
      payload: permintaanPersetujuan.payload,
      createdAt: permintaanPersetujuan.createdAt,
      applicantName: users.name,
    })
    .from(permintaanPersetujuan)
    .innerJoin(users, eq(permintaanPersetujuan.diajukanOleh, users.id))
    .where(and(
      eq(permintaanPersetujuan.jenis, 'pengeluaran_keuangan'),
      eq(permintaanPersetujuan.status, PermintaanPersetujuanStatus.MENUNGGU)
    ))
    .orderBy(asc(permintaanPersetujuan.createdAt));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Persetujuan Pengeluaran</h1>
        <p className="text-muted-foreground">
          Pengeluaran minimal Rp100.000 harus disetujui sebelum direalisasikan ke buku kas.
        </p>
      </div>
      <div className="grid gap-4">
        {requests.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="font-medium">Tidak ada pengajuan menunggu</p>
              <p className="mt-1 text-sm text-muted-foreground">Pengajuan pengeluaran baru akan muncul di sini.</p>
            </CardContent>
          </Card>
        ) : requests.map((request) => {
          const payload = parsePayload(request.payload);
          return (
            <Card key={request.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle>{payload?.kategori ?? 'Pengajuan tidak valid'}</CardTitle>
                    <CardDescription>
                      Diajukan {formatWIBDateOnly(request.createdAt)} oleh {request.applicantName}
                    </CardDescription>
                  </div>
                  {payload && <p className="text-xl font-semibold">{formatRupiah(BigInt(payload.nominal))}</p>}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {!payload ? (
                  <p role="alert" className="text-sm text-destructive">
                    Payload pengajuan tidak valid. Pengajuan tidak dapat diputuskan melalui halaman ini.
                  </p>
                ) : (
                  <>
                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                      <div><dt className="text-muted-foreground">Periode</dt><dd className="font-medium">{payload.periode}</dd></div>
                      <div><dt className="text-muted-foreground">Tanggal transaksi</dt><dd className="font-medium">{payload.tanggal}</dd></div>
                      <div><dt className="text-muted-foreground">Jenis</dt><dd className="font-medium capitalize">{payload.jenis}</dd></div>
                      <div><dt className="text-muted-foreground">Penerima</dt><dd className="font-medium">{payload.penerima || '—'}</dd></div>
                      <div><dt className="text-muted-foreground">Nomor bukti</dt><dd className="font-medium">{payload.nomorBukti || '—'}</dd></div>
                      <div className="sm:col-span-2"><dt className="text-muted-foreground">Keterangan</dt><dd className="font-medium">{payload.keterangan}</dd></div>
                    </dl>
                    <form action={decideExpenseApprovalAction.bind(null, request.id)} className="space-y-3 border-t pt-4">
                      <label className="block space-y-1 text-sm">
                        <span>Catatan keputusan (opsional untuk persetujuan)</span>
                        <textarea name="alasan" rows={2} maxLength={1000} className="w-full rounded-md border bg-background px-3 py-2" placeholder="Catatan pemeriksaan Ketua" />
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button name="keputusan" value="setujui" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
                          Setujui dan Realisasikan
                        </button>
                        <button name="keputusan" value="tolak" className="rounded-md border border-destructive px-4 py-2 text-sm font-medium text-destructive">
                          Tolak Pengajuan
                        </button>
                      </div>
                      <p className="text-xs text-muted-foreground">Saldo dan status buku kas divalidasi ulang sebelum jurnal dibuat.</p>
                    </form>
                  </>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
