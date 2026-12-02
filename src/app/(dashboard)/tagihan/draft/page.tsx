import { eq } from 'drizzle-orm';
import { ArrowLeft, Play } from 'lucide-react';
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
import { pelanggan, tarif } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { Permission, UserRole } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { createTagihanDraftAction } from '@/server/actions/tagihan';
import { userHasPermission } from '@/server/auth/access';

async function handleCreateDraft(formData: FormData): Promise<void> {
  await createTagihanDraftAction(formData);
}

export default async function TagihanDraftPage() {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TAGIHAN_GENERATE)) {
    redirect('/dashboard');
  }
  const wilayahId =
    session.user.role === UserRole.SEKSI_IURAN ? (session.user.wilayahId ?? undefined) : undefined;
  if (session.user.role === UserRole.SEKSI_IURAN && !wilayahId) {
    redirect('/dashboard');
  }

  const allPelanggan = await db
    .select({ id: pelanggan.id, nomorPelanggan: pelanggan.nomorPelanggan, nama: pelanggan.nama })
    .from(pelanggan)
    .where(wilayahId ? eq(pelanggan.wilayahId, wilayahId) : undefined)
    .orderBy(pelanggan.nama);

  const activeTarif = await db
    .select({
      id: tarif.id,
      kode: tarif.kode,
      nama: tarif.nama,
      nominal: tarif.nominal,
    })
    .from(tarif)
    .orderBy(tarif.nama);

  const currentPeriode = new Date().toISOString().slice(0, 7);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/tagihan" className="btn btn-ghost">
          <ArrowLeft className="mr-1 size-4" />
          Kembali
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Buat Tagihan Draf</h1>
          <p className="text-muted-foreground">
            Buat tagihan draf untuk pelanggan tertentu. Draf dapat diterbitkan nanti.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Play className="size-5" />
            Data Tagihan Draf
          </CardTitle>
          <CardDescription>
            Isi data tagihan draf. Setelah disimpan, tagihan akan memiliki status DRAFT dan dapat
            diterbitkan kapan saja.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={handleCreateDraft} method="POST" className="space-y-6" id="draftForm">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <Label htmlFor="pelangganId">Pelanggan *</Label>
                <Select name="pelangganId" required>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih pelanggan" />
                  </SelectTrigger>
                  <SelectContent>
                    {allPelanggan.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.nomorPelanggan} - {p.nama}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="tarifId">Tarif *</Label>
                <Select name="tarifId" required>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih tarif" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeTarif.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.kode} - {t.nama} ({formatRupiah(t.nominal)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="periode">Periode *</Label>
                <Input id="periode" name="periode" type="month" required value={currentPeriode} />
              </div>

              <div>
                <Label htmlFor="jatuhTempo">Jatuh Tempo *</Label>
                <Input
                  id="jatuhTempo"
                  name="jatuhTempo"
                  type="date"
                  required
                  min={new Date().toISOString().slice(0, 10)}
                />
              </div>

              <div>
                <Label htmlFor="nominal">Nominal (Rp) *</Label>
                <Input id="nominal" name="nominal" type="number" required min="0" placeholder="0" />
              </div>

              <div>
                <Label htmlFor="sumber">Sumber</Label>
                <Select name="sumber" defaultValue="manual">
                  <SelectTrigger>
                    <SelectValue placeholder="Manual" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual">Manual</SelectItem>
                    <SelectItem value="otomatis">Otomatis</SelectItem>
                    <SelectItem value="migrasi">Migrasi</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t pt-6">
              <Link href="/tagihan" className="btn btn-outline">
                Batal
              </Link>
              <Button type="submit" className="btn-primary">
                <Play className="mr-2 size-4" />
                Simpan Draf
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
