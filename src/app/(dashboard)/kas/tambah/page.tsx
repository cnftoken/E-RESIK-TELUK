import { format } from 'date-fns';
import { ArrowLeft, Calculator, Check, X } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getServerSession } from '@/lib/auth-server';
import { canAccessDashboard } from '@/server/auth/page-access';

export default async function KasTambahPage(searchParams: Promise<{ periode?: string }>) {
  const session = await getServerSession();
  if (!session?.user || !canAccessDashboard(session.user)) {
    redirect('/dashboard');
  }

  const { periode: periodeParam } = await searchParams;
  const selectedPeriode = periodeParam || format(new Date(), 'yyyy-MM');

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/kas" className="btn btn-ghost">
          <ArrowLeft className="mr-1 size-4" />
          Kembali
        </Link>
        <div className="flex-1">
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
            <Calculator className="size-6" />
            Tambah Buku Kas
          </h1>
          <p className="text-muted-foreground">Buat buku kas baru untuk periode tertentu</p>
        </div>
      </div>

      <form action="/api/kas" method="POST" className="space-y-6" id="kasForm">
        <Card>
          <CardHeader>
            <CardTitle>Informasi Buku Kas</CardTitle>
            <CardDescription>Isi data dasar buku kas</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="periode">Periode *</Label>
              <Input
                id="periode"
                name="periode"
                type="month"
                value={selectedPeriode}
                required
                onChange={(e) => {
                  window.location.href = `/kas/tambah?periode=${e.target.value}`;
                }}
              />
            </div>

            <div>
              <Label htmlFor="saldoAwal">Saldo Awal (Rp) *</Label>
              <Input
                id="saldoAwal"
                name="saldoAwal"
                type="number"
                min="0"
                step="1"
                value="0"
                required
                placeholder="0"
                onChange={(e) => {
                  e.target.value = e.target.value.replace(/\D/g, '');
                }}
              />
            </div>

            <div>
              <Label htmlFor="catatan">Catatan (Opsional)</Label>
              <textarea
                id="catatan"
                name="catatan"
                rows={3}
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="Catatan tambahan untuk buku kas ini..."
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-4 border-t pt-4">
          <Link href="/kas" className="btn btn-secondary">
            <X className="mr-2 size-4" />
            Batal
          </Link>
          <Button type="submit" className="btn btn-primary">
            <Check className="mr-2 size-4" />
            Buat Buku Kas
          </Button>
        </div>
      </form>
    </div>
  );
}
