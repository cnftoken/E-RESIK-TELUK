'use client';

import { ArrowLeft, Save } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { updateKategoriAction } from '@/server/actions/kategori';

interface KategoriValue {
  id: string;
  kode: string;
  nama: string;
  deskripsi: string | null;
  isActive: boolean;
}

export function KategoriEditForm({ kategori }: { kategori: KategoriValue }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  function handleSubmit(formData: FormData) {
    setError('');
    startTransition(async () => {
      try {
        const result = await updateKategoriAction(kategori.id, formData);
        if ('error' in result) {
          setError(result.error ?? 'Terjadi kesalahan. Silakan coba kembali.');
          return;
        }
        router.push('/kategori');
        router.refresh();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Gagal memperbarui kategori.');
      }
    });
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Informasi Kategori</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="kode">Kode Kategori</Label>
            <Input id="kode" name="kode" defaultValue={kategori.kode} maxLength={20} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="nama">Nama Kategori</Label>
            <Input id="nama" name="nama" defaultValue={kategori.nama} maxLength={100} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="deskripsi">Deskripsi</Label>
            <Textarea
              id="deskripsi"
              name="deskripsi"
              defaultValue={kategori.deskripsi ?? ''}
              maxLength={500}
              rows={4}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="isActive">Status</Label>
            <select
              id="isActive"
              name="isActive"
              defaultValue={String(kategori.isActive)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="true">Aktif</option>
              <option value="false">Nonaktif</option>
            </select>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Link
              href="/kategori"
              className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent"
            >
              <ArrowLeft className="mr-2 size-4" />
              Kembali
            </Link>
            <Button type="submit" disabled={pending}>
              <Save className="mr-2 size-4" />
              {pending ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
