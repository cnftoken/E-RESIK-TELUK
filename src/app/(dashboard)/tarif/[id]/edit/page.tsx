import { format } from 'date-fns';
import { eq } from 'drizzle-orm';
import { Tag, ArrowLeft, Save } from 'lucide-react';
import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';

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
import { Textarea } from '@/components/ui/textarea';
import { db } from '@/db';
import { tarif, kategori } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { Permission, TarifStatus } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';

interface TarifEditPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}

export default async function TarifEditPage({ params, searchParams }: TarifEditPageProps) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TARIFF_USUL)) {
    redirect('/dashboard');
  }

  const { id } = await params;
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
      catatan: tarif.catatan,
      approvedAt: tarif.approvedAt,
      kategoriNama: kategori.nama,
      kategoriKode: kategori.kode,
    })
    .from(tarif)
    .leftJoin(kategori, eq(tarif.kategoriId, kategori.id))
    .where(eq(tarif.id, id))
    .limit(1);

  if (tarifResult.length === 0) {
    notFound();
  }

  const t = tarifResult[0];
  const { error } = await searchParams;

  if (t.status !== TarifStatus.DRAFT && t.status !== TarifStatus.DITOLAK) {
    redirect(`/tarif/${t.id}`);
  }

  const allKategori = await db
    .select({ id: kategori.id, nama: kategori.nama, kode: kategori.kode })
    .from(kategori)
    .where(eq(kategori.isActive, true))
    .orderBy(kategori.nama);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/tarif/${t.id}`} className="btn btn-ghost">
          <ArrowLeft className="mr-1 size-4" />
          Kembali
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Edit Tarif</h1>
          <p className="text-muted-foreground">
            Kode: {t.kode} · Status: {getStatusLabel(t.status)}
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Tag className="size-5" />
            Form Edit Tarif
          </CardTitle>
          <CardDescription>
            Hanya tarif dengan status Draft atau Ditolak yang dapat diedit.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={`/api/tarif/${t.id}/edit`} method="POST" className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <Label htmlFor="kode" className="sr-only">
                  Kode
                </Label>
                <Input
                  id="kode"
                  name="kode"
                  value={t.kode}
                  readOnly
                  className="bg-muted font-mono"
                />
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="nama">Nama Tarif *</Label>
                <Input id="nama" name="nama" required defaultValue={t.nama} maxLength={100} />
              </div>

              <div>
                <Label htmlFor="kategoriId">Kategori *</Label>
                <Select name="kategoriId" required defaultValue={t.kategoriId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih kategori" />
                  </SelectTrigger>
                  <SelectContent>
                    {allKategori.map((kat) => (
                      <SelectItem key={kat.id} value={kat.id}>
                        {kat.nama} ({kat.kode})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="nominal">Nominal (Rupiah) *</Label>
                <Input
                  id="nominal"
                  name="nominal"
                  type="number"
                  required
                  min="1"
                  step="1"
                  defaultValue={t.nominal.toString()}
                  inputMode="numeric"
                />
              </div>

              <div>
                <Label htmlFor="berlakuMulai">Berlaku Mulai *</Label>
                <Input
                  id="berlakuMulai"
                  name="berlakuMulai"
                  type="date"
                  required
                  defaultValue={format(new Date(t.berlakuMulai), 'yyyy-MM-dd')}
                />
              </div>

              <div>
                <Label htmlFor="berlakuSampai">Berlaku Sampai</Label>
                <Input
                  id="berlakuSampai"
                  name="berlakuSampai"
                  type="date"
                  defaultValue={
                    t.berlakuSampai ? format(new Date(t.berlakuSampai), 'yyyy-MM-dd') : ''
                  }
                  placeholder="Opsional"
                />
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="alasan">Alasan Perubahan *</Label>
                <Textarea
                  id="alasan"
                  name="alasan"
                  rows={3}
                  required
                  minLength={5}
                  maxLength={1000}
                  placeholder="Jelaskan alasan perubahan usulan tarif ini."
                />
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="catatan">Catatan Tambahan</Label>
                <Textarea
                  id="catatan"
                  name="catatan"
                  rows={3}
                  defaultValue={t.catatan || ''}
                  placeholder="Alasan usulan, catatan perhitungan, atau informasi tambahan..."
                  maxLength={1000}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t pt-6">
              <Link href={`/tarif/${t.id}`} className="btn btn-outline">
                Batal
              </Link>
              <Button type="submit" className="btn-primary">
                <Save className="mr-2 size-4" />
                Simpan Perubahan
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    draft: 'Draft',
    menunggu_persetujuan: 'Menunggu Persetujuan',
    disetujui: 'Disetujui',
    ditolak: 'Ditolak',
    tidak_aktif: 'Tidak Aktif',
  };
  return labels[status] || status;
}
