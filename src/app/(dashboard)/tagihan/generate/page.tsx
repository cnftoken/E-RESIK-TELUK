import { format } from 'date-fns';
import { and, eq } from 'drizzle-orm';
import { Calendar, ArrowLeft, Play } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { db } from '@/db';
import { tarif, wilayah, kategori } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { Permission, TarifStatus, UserRole } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';
import { userHasPermission } from '@/server/auth/access';
import { getPengaturanUmum } from '@/server/services/pengaturan';

export default async function TagihanGeneratePage() {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TAGIHAN_GENERATE)) {
    redirect('/dashboard');
  }
  const wilayahId =
    session.user.role === UserRole.SEKSI_IURAN ? (session.user.wilayahId ?? undefined) : undefined;
  if (session.user.role === UserRole.SEKSI_IURAN && !wilayahId) {
    redirect('/dashboard');
  }

  const allWilayah = await db
    .select({ id: wilayah.id, nama: wilayah.nama, kode: wilayah.kode })
    .from(wilayah)
    .where(and(eq(wilayah.isActive, true), wilayahId ? eq(wilayah.id, wilayahId) : undefined))
    .orderBy(wilayah.nama);

  const allKategori = await db
    .select({ id: kategori.id, nama: kategori.nama, kode: kategori.kode })
    .from(kategori)
    .where(eq(kategori.isActive, true))
    .orderBy(kategori.nama);

  const activeTarif = await db
    .select({
      id: tarif.id,
      kode: tarif.kode,
      nama: tarif.nama,
      nominal: tarif.nominal,
      kategoriId: tarif.kategoriId,
      kategoriNama: kategori.nama,
      berlakuMulai: tarif.berlakuMulai,
      berlakuSampai: tarif.berlakuSampai,
    })
    .from(tarif)
    .leftJoin(kategori, eq(tarif.kategoriId, kategori.id))
    .where(eq(tarif.status, TarifStatus.DISETUJUI))
    .orderBy(tarif.nama);

  const currentPeriode = formatWIB(new Date(), 'yyyy-MM');
  const pengaturan = await getPengaturanUmum();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/tagihan" className="btn btn-ghost">
          <ArrowLeft className="mr-1 size-4" />
          Kembali
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Generate Tagihan</h1>
          <p className="text-muted-foreground">
            Buat tagihan massal untuk pelanggan aktif berdasarkan tarif yang berlaku
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="size-5" />
            Parameter Generate
          </CardTitle>
          <CardDescription>
            Pilih parameter untuk generate tagihan. Tagihan akan dibuat untuk pelanggan aktif yang
            memiliki tarif berlaku.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            action="/api/tagihan/generate"
            method="POST"
            className="space-y-6"
            id="generateForm"
          >
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="periode">Periode *</Label>
                <Input
                  id="periode"
                  name="periode"
                  type="month"
                  required
                  value={currentPeriode}
                  max={currentPeriode}
                />
              </div>

              <div className="flex items-center rounded-md border px-3 py-2 text-sm text-muted-foreground">
                Jatuh tempo otomatis tanggal {pengaturan.tanggalJatuhTempo} setiap bulan. Untuk
                bulan yang lebih pendek, digunakan hari terakhir bulan tersebut.
              </div>

              <div>
                <Label htmlFor="wilayahId">Wilayah Tugas</Label>
                {allWilayah.map((w) => (
                  <div key={w.id}>
                    <input type="hidden" name="wilayahId" value={w.id} />
                    <p className="mt-2 text-sm text-muted-foreground">
                      {w.nama} ({w.kode})
                    </p>
                  </div>
                ))}
              </div>

              <div>
                <Label htmlFor="kategoriId">Filter Kategori Tarif (Opsional)</Label>
                <Select name="kategoriId">
                  <SelectTrigger>
                    <SelectValue placeholder="Semua Kategori" />
                  </SelectTrigger>
                  <SelectContent>
                    {allKategori.map((k) => (
                      <SelectItem key={k.id} value={k.id}>
                        {k.nama} ({k.kode})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="border-t pt-6">
              <h3 className="mb-4 font-medium">Tarif Aktif yang Akan Digunakan</h3>
              <div className="max-h-64 overflow-y-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted">
                    <tr>
                      <th className="p-3 text-left font-medium">Kode</th>
                      <th className="p-3 text-left font-medium">Nama Tarif</th>
                      <th className="p-3 text-left font-medium">Kategori</th>
                      <th className="p-3 text-right font-medium">Nominal</th>
                      <th className="p-3 text-left font-medium">Berlaku</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeTarif.length === 0 ? (
                      <tr>
                        <td className="p-3 text-center text-muted-foreground" colSpan={5}>
                          Tidak ada tarif DISETUJUI yang berlaku
                        </td>
                      </tr>
                    ) : (
                      activeTarif.map((t) => (
                        <tr key={t.id} className="border-t hover:bg-muted/50">
                          <td className="p-3 font-mono">{t.kode}</td>
                          <td className="p-3">{t.nama}</td>
                          <td className="p-3">{t.kategoriNama}</td>
                          <td className="p-3 text-right font-mono">{formatRupiah(t.nominal)}</td>
                          <td className="p-3 text-xs text-muted-foreground">
                            {format(new Date(t.berlakuMulai), 'dd MMM yyyy')}
                            {t.berlakuSampai &&
                              ` - ${format(new Date(t.berlakuSampai), 'dd MMM yyyy')}`}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              {activeTarif.length === 0 && (
                <p className="mt-2 text-sm text-destructive">
                  Tidak ada tarif yang disetujui. Generate tidak bisa dilanjutkan.
                </p>
              )}
            </div>

            <div className="flex justify-end gap-3 border-t pt-6">
              <Link href="/tagihan" className="btn btn-outline">
                Batal
              </Link>
              <Button type="submit" disabled={activeTarif.length === 0} className="btn-primary">
                <Play className="mr-2 size-4" />
                Generate Tagihan
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
