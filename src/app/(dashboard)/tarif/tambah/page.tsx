import { format } from 'date-fns';
import { eq, and } from 'drizzle-orm';
import { Tag, ArrowLeft, Save } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
import { db } from '@/db';
import { kategori, nomorUrut } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { Permission } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';

export default async function TarifTambahPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TARIFF_USUL)) {
    redirect('/dashboard');
  }

  const allKategori = await db
    .select({ id: kategori.id, nama: kategori.nama, kode: kategori.kode })
    .from(kategori)
    .where(eq(kategori.isActive, true))
    .orderBy(kategori.nama);

  const nextNomorUrutResult = await db
    .select({ value: nomorUrut.lastNumber })
    .from(nomorUrut)
    .where(and(eq(nomorUrut.prefix, 'TRF'), eq(nomorUrut.periode, 'TARIF')))
    .limit(1);

  const nextNomorUrut = (nextNomorUrutResult[0]?.value ?? 0) + 1;
  const nextKode = `TRF-${String(nextNomorUrut).padStart(4, '0')}`;
  const { error } = await searchParams;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/tarif" className="btn btn-ghost">
          <ArrowLeft className="mr-1 size-4" />
          Kembali
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Usulkan Tarif Baru</h1>
          <p className="text-muted-foreground">
            Kode tarif akan digenerate otomatis setelah disimpan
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
            Form Tarif Baru
          </CardTitle>
          <CardDescription>
            Isi form di bawah untuk mengusulkan tarif baru. Tarif akan berstatus Draft dan
            memerlukan persetujuan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action="/api/tarif" method="POST" className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <Label htmlFor="kode" className="sr-only">
                  Kode
                </Label>
                <Input id="kode" value={nextKode} readOnly className="bg-muted font-mono" />
                <p className="mt-1 text-xs text-muted-foreground">
                  Kode akan digenerate otomatis: {nextKode}
                </p>
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="nama">Nama Tarif *</Label>
                <Input
                  id="nama"
                  name="nama"
                  required
                  placeholder="Contoh: Retribusi Sampah Rumah Tangga Bulanan"
                  maxLength={100}
                />
              </div>

              <div>
                <Label htmlFor="kategoriId">Kategori *</Label>
                <Select name="kategoriId" required>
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
                  placeholder="Contoh: 25000"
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
                  value={format(new Date(), 'yyyy-MM-dd')}
                />
              </div>

              <div>
                <Label htmlFor="berlakuSampai">Berlaku Sampai</Label>
                <Input
                  id="berlakuSampai"
                  name="berlakuSampai"
                  type="date"
                  placeholder="Opsional - kosongkan jika tidak berakhir"
                />
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="alasan">Alasan Usulan *</Label>
                <Textarea
                  id="alasan"
                  name="alasan"
                  rows={3}
                  required
                  minLength={5}
                  maxLength={1000}
                  placeholder="Jelaskan dasar dan alasan pengajuan tarif ini."
                />
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="catatan">Catatan Tambahan</Label>
                <Textarea
                  id="catatan"
                  name="catatan"
                  rows={3}
                  placeholder="Alasan usulan, catatan perhitungan, atau informasi tambahan..."
                  maxLength={1000}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t pt-6">
              <Link href="/tarif" className="btn btn-outline">
                Batal
              </Link>
              <Button type="submit" className="btn-primary">
                <Save className="mr-2 size-4" />
                Simpan sebagai Draft
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
