'use client';

import { Check, X } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface KasTambahFormProps {
  selectedPeriode: string;
}

export function KasTambahForm({ selectedPeriode }: KasTambahFormProps) {
  return (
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
              defaultValue={selectedPeriode}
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
              defaultValue="0"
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
              className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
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
  );
}
