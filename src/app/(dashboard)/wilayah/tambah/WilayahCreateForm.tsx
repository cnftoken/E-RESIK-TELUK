'use client';

import { ArrowLeft, Save } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createWilayahAction } from '@/server/actions/wilayah';

interface ParentOption {
  id: string;
  kode: string;
  nama: string;
  level: number;
}

interface WilayahFormProps {
  parents: ParentOption[];
  initialParentId?: string;
}

export function WilayahCreateForm({ parents, initialParentId = '' }: WilayahFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [parentId, setParentId] = useState(initialParentId);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const selectedParent = parents.find((parent) => parent.id === parentId);
  const level = selectedParent ? selectedParent.level + 1 : 1;
  const levelName = level === 1 ? 'RW' : level === 2 ? 'RT' : 'Blok';

  function handleSubmit(formData: FormData) {
    setError('');
    setFieldErrors({});
    formData.set('parentId', parentId);
    formData.set('level', String(level));
    formData.set('isActive', 'true');

    startTransition(async () => {
      try {
        const result = await createWilayahAction(formData);
        if ('error' in result) {
          setError(result.error ?? 'Terjadi kesalahan. Silakan coba kembali.');
          if ('details' in result && result.details) {
            setFieldErrors(
              Object.fromEntries(
                Object.entries(result.details).filter((entry): entry is [string, string[]] =>
                  Array.isArray(entry[1])
                )
              )
            );
          }
          return;
        }
        router.push('/wilayah');
        router.refresh();
      } catch (submissionError) {
        setError(
          submissionError instanceof Error
            ? submissionError.message
            : 'Gagal menyimpan wilayah. Silakan coba kembali.'
        );
      }
    });
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Informasi Wilayah</CardTitle>
        <p className="text-sm text-muted-foreground">
          Tentukan kode, nama, dan posisi wilayah dalam hierarki RW, RT, dan Blok.
        </p>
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
              <option value="">Tidak ada induk (wilayah RW)</option>
              {parents.map((parent) => (
                <option key={parent.id} value={parent.id}>
                  {'— '.repeat(parent.level - 1)}
                  {parent.kode} · {parent.nama} ({parent.level === 1 ? 'RW' : 'RT'})
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">
              {parentId
                ? 'Wilayah baru akan menjadi ' + levelName + ' di bawah induk yang dipilih.'
                : 'Pilih tanpa induk untuk membuat wilayah tingkat RW.'}
            </p>
            {fieldErrors.parentId?.map((message) => (
              <p key={message} className="text-sm text-destructive">
                {message}
              </p>
            ))}
          </div>

          <div className="space-y-2">
            <Label htmlFor="levelDisplay">Tingkat Wilayah</Label>
            <Input id="levelDisplay" value={levelName} readOnly disabled />
            <input type="hidden" name="level" value={level} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="kode">Kode Wilayah</Label>
            <Input
              id="kode"
              name="kode"
              placeholder={
                level === 1 ? 'Contoh: RW-001' : level === 2 ? 'Contoh: RT-001' : 'Contoh: BLK-001'
              }
              maxLength={50}
              required
            />
            {fieldErrors.kode?.map((message) => (
              <p key={message} className="text-sm text-destructive">
                {message}
              </p>
            ))}
          </div>

          <div className="space-y-2">
            <Label htmlFor="nama">Nama Wilayah</Label>
            <Input id="nama" name="nama" placeholder={levelName + ' 01'} maxLength={100} required />
            {fieldErrors.nama?.map((message) => (
              <p key={message} className="text-sm text-destructive">
                {message}
              </p>
            ))}
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Link
              href="/wilayah"
              className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <ArrowLeft className="mr-2 size-4" />
              Kembali
            </Link>
            <Button type="submit" disabled={pending}>
              <Save className="mr-2 size-4" />
              {pending ? 'Menyimpan...' : 'Simpan Wilayah'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
