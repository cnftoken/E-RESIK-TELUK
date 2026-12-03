import { eq } from 'drizzle-orm';
import { ArrowLeft, PlusCircle } from 'lucide-react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { db } from '@/db';
import { bukuKas } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { BukuKasStatus } from '@/lib/domain';
import { canWriteKas } from '@/server/auth/page-access';

interface KasTransaksiTambahPageProps {
  params: Promise<{ id: string }>;
}

export default async function KasTransaksiTambahPage({ params }: KasTransaksiTambahPageProps) {
  const session = await getServerSession();
  if (!session?.user || !canWriteKas(session.user)) {
    redirect('/dashboard');
  }

  const { id } = await params;
  const [cashBook] = await db
    .select({ id: bukuKas.id, periode: bukuKas.periode, status: bukuKas.status })
    .from(bukuKas)
    .where(eq(bukuKas.id, id))
    .limit(1);

  if (!cashBook) notFound();
  if (cashBook.status !== BukuKasStatus.DRAFT && cashBook.status !== BukuKasStatus.DIBUKA_KEMBALI) {
    redirect(`/kas/${id}`);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/kas/${id}`} className="btn btn-ghost">
          <ArrowLeft className="mr-1 size-4" />
          Kembali
        </Link>
        <div className="flex-1">
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
            <PlusCircle className="size-6" />
            Tambah Transaksi Kas
          </h1>
          <p className="text-muted-foreground">Buku kas periode {cashBook.periode}</p>
        </div>
      </div>

      <form action={`/api/kas/${id}/transaksi`} method="POST" className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Rincian Transaksi</CardTitle>
            <CardDescription>
              Catat pemasukan non-pembayaran warga atau pengeluaran manual. Penerimaan
              pembayaran warga sudah masuk ke kas melalui setoran terverifikasi dan tidak boleh
              dicatat ulang.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="jenis">Jenis transaksi *</Label>
              <select
                id="jenis"
                name="jenis"
                required
                defaultValue="PEMASUKAN"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="PEMASUKAN">Pemasukan</option>
                <option value="PENGELUARAN">Pengeluaran</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="nominal">Nominal (Rp) *</Label>
              <Input
                id="nominal"
                name="nominal"
                type="number"
                min="1"
                max="999999999999999"
                step="1"
                inputMode="numeric"
                required
                placeholder="Contoh: 150000"
              />
              <p className="text-xs text-muted-foreground">
                Masukkan nominal rupiah dalam bilangan bulat, maksimal 15 digit.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="keterangan">Keterangan *</Label>
              <Textarea
                id="keterangan"
                name="keterangan"
                minLength={1}
                maxLength={500}
                rows={4}
                required
                placeholder="Jelaskan sumber pemasukan atau keperluan pengeluaran."
              />
            </div>
          </CardContent>
        </Card>
        <div className="flex justify-end gap-3 border-t pt-4">
          <Button variant="outline" asChild>
            <Link href={`/kas/${id}`}>Batal</Link>
          </Button>
          <Button type="submit">Simpan Transaksi</Button>
        </div>
      </form>
    </div>
  );
}
