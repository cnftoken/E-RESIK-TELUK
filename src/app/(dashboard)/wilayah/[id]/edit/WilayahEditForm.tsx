'use client';

import { ArrowLeft, Save } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { updateWilayahAction } from '@/server/actions/wilayah';

interface WilayahValue {
  id: string;
  kode: string;
  nama: string;
  level: number;
  parentId: string | null;
  isActive: boolean;
}
interface ParentOption {
  id: string;
  kode: string;
  nama: string;
  level: number;
}

export function WilayahEditForm({
  wilayah,
  parents,
}: {
  wilayah: WilayahValue;
  parents: ParentOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [parentId, setParentId] = useState(wilayah.parentId ?? '');
  const [error, setError] = useState('');
  const selectedParent = parents.find((parent) => parent.id === parentId);
  const level = selectedParent ? selectedParent.level + 1 : 1;
  const levelName = level === 1 ? 'RW' : level === 2 ? 'RT' : 'Blok';

  function handleSubmit(formData: FormData) {
    setError('');
    formData.set('parentId', parentId);
    formData.set('level', String(level));
    startTransition(async () => {
      try {
        const result = await updateWilayahAction(wilayah.id, formData);
        if ('error' in result) {
          setError(result.error ?? 'Terjadi kesalahan. Silakan coba kembali.');
          return;
        }
        router.push('/wilayah');
        router.refresh();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Gagal memperbarui wilayah.');
      }
    });
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Informasi Wilayah</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="parentId">Wilayah Induk</Label>
            <select
              id="parentId"
              value={parentId}
              onChange={(event) => setParentId(event.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Tidak ada induk (RW)</option>
              {parents.map((parent) => (
                <option key={parent.id} value={parent.id}>
                  {'— '.repeat(parent.level - 1)}
                  {parent.kode} · {parent.nama}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="levelDisplay">Tingkat Wilayah</Label>
            <Input id="levelDisplay" value={levelName} readOnly disabled />
          </div>
          <div className="space-y-2">
            <Label htmlFor="kode">Kode Wilayah</Label>
            <Input id="kode" name="kode" defaultValue={wilayah.kode} maxLength={50} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="nama">Nama Wilayah</Label>
            <Input id="nama" name="nama" defaultValue={wilayah.nama} maxLength={100} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="isActive">Status</Label>
            <select
              id="isActive"
              name="isActive"
              defaultValue={String(wilayah.isActive)}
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
              href="/wilayah"
              className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent"
            >
              {' '}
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
