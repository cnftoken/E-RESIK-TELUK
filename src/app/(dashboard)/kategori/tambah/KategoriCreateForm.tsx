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
import { createKategoriAction } from '@/server/actions/kategori';

export function KategoriCreateForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function handleSubmit(formData: FormData) {
    setError('');
    setFieldErrors({});
    formData.set('isActive', 'true');

    startTransition(async () => {
      try {
        const result = await createKategoriAction(formData);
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

        router.push('/kategori');
        router.refresh();
      } catch (submissionError) {
        setError(
          submissionError instanceof Error
            ? submissionError.message
            : 'Gagal menyimpan kategori. Silakan coba kembali.'
        );
      }
    });
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Informasi Kategori</CardTitle>
        <p className="text-sm text-muted-foreground">
          Isi kode unik dan nama kategori sesuai klasifikasi yang ditetapkan pengelola.
        </p>
      </CardHeader>
      <CardContent>
        <form action={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="kode">Kode Kategori</Label>
            <Input
              id="kode"
              name="kode"
              placeholder="Contoh: RT, USAHA, INDUSTRI"
              maxLength={20}
              autoComplete="off"
              required
            />
            {fieldErrors.kode?.map((message) => (
              <p key={message} className="text-sm text-destructive">
                {message}
              </p>
            ))}
          </div>

          <div className="space-y-2">
            <Label htmlFor="nama">Nama Kategori</Label>
            <Input
              id="nama"
              name="nama"
              placeholder="Contoh: Rumah Tangga"
              maxLength={100}
              required
            />
            {fieldErrors.nama?.map((message) => (
              <p key={message} className="text-sm text-destructive">
                {message}
              </p>
            ))}
          </div>

          <div className="space-y-2">
            <Label htmlFor="deskripsi">Deskripsi</Label>
            <Textarea
              id="deskripsi"
              name="deskripsi"
              placeholder="Jelaskan kriteria atau karakteristik kategori (opsional)."
              maxLength={500}
              rows={4}
            />
            {fieldErrors.deskripsi?.map((message) => (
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
              href="/kategori"
              className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <ArrowLeft className="mr-2 size-4" />
              Kembali
            </Link>
            <Button type="submit" disabled={pending}>
              <Save className="mr-2 size-4" />
              {pending ? 'Menyimpan...' : 'Simpan Kategori'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
