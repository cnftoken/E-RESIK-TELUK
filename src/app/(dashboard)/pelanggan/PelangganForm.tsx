'use client';

import { ArrowLeft, Save } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PelangganStatus } from '@/lib/domain';
import { createPelangganAction, updatePelangganAction } from '@/server/actions/pelanggan';

interface Option {
  id: string;
  kode: string;
  nama: string;
}
export interface PelangganFormValue {
  id?: string;
  userId?: string | null;
  nomorPelanggan: string;
  nama: string;
  alamat: string;
  rt: string;
  rw: string;
  wilayahId: string;
  kategoriId: string;
  noTelp: string | null;
  email: string | null;
  status: PelangganStatus;
  nikLast4?: string;
}
interface Props {
  mode: 'create' | 'edit';
  initialData?: PelangganFormValue;
  wilayah: Option[];
  kategori: Option[];
}

export function PelangganForm({ mode, initialData, wilayah, kategori }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function handleSubmit(formData: FormData) {
    setError('');
    setFieldErrors({});
    startTransition(async () => {
      try {
        const result =
          mode === 'edit' && initialData?.id
            ? await updatePelangganAction(initialData.id, formData)
            : await createPelangganAction(formData);
        if ('error' in result) {
          setError(result.error ?? 'Terjadi kesalahan. Silakan coba kembali.');
          if ('details' in result && result.details) {
            const details = result.details as Record<string, unknown>;
            setFieldErrors(
              Object.fromEntries(
                Object.entries(details).filter(
                  (entry): entry is [string, string[]] =>
                    Array.isArray(entry[1]) &&
                    entry[1].every((message) => typeof message === 'string')
                )
              )
            );
          }
          return;
        }
        if (
          mode === 'create' &&
          'nomorPelanggan' in result &&
          typeof result.nomorPelanggan === 'string'
        ) {
          router.push(`/pengguna?search=${encodeURIComponent(result.nomorPelanggan)}`);
        } else {
          router.push('/pelanggan');
        }
        router.refresh();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Gagal menyimpan data pelanggan.');
      }
    });
  }

  const value = initialData;
  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <CardTitle>Data Pelanggan</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={handleSubmit} className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={mode === 'edit' ? 'nomorPelanggan' : undefined}>Nomor Pelanggan</Label>
            {mode === 'edit' ? (
              <>
                <Input
                  id="nomorPelanggan"
                  value={value?.nomorPelanggan ?? ''}
                  readOnly
                  aria-readonly="true"
                />
                <p className="text-xs text-muted-foreground">
                  Nomor pelanggan permanen dan tidak berubah saat nomor telepon diperbarui.
                </p>
              </>
            ) : (
              <p className="rounded-md border border-input bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
                Dibuat otomatis oleh sistem saat data disimpan dan tidak berubah saat nomor telepon
                diperbarui.
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="nama">Nama Lengkap</Label>
            <Input id="nama" name="nama" defaultValue={value?.nama} maxLength={255} required />
            {fieldErrors.nama?.map((message) => (
              <p key={message} className="text-sm text-destructive">
                {message}
              </p>
            ))}
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="nik">
              NIK {mode === 'edit' ? '(opsional, isi hanya jika ingin mengganti)' : ''}
            </Label>
            <Input
              id="nik"
              name="nik"
              inputMode="numeric"
              maxLength={16}
              minLength={16}
              pattern="[0-9]{16}"
              required={mode === 'create'}
              placeholder={
                mode === 'edit'
                  ? `NIK tersimpan berakhir ${value?.nikLast4 ?? '****'}; kosongkan jika tidak diubah`
                  : 'Masukkan 16 digit NIK'
              }
            />
            {fieldErrors.nik?.map((message) => (
              <p key={message} className="text-sm text-destructive">
                {message}
              </p>
            ))}
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="alamat">Alamat</Label>
            <Input id="alamat" name="alamat" defaultValue={value?.alamat} required />
            {fieldErrors.alamat?.map((message) => (
              <p key={message} className="text-sm text-destructive">
                {message}
              </p>
            ))}
          </div>
          <div className="space-y-2">
            <Label htmlFor="rt">RT</Label>
            <Input id="rt" name="rt" defaultValue={value?.rt} maxLength={10} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rw">RW</Label>
            <Input id="rw" name="rw" defaultValue={value?.rw} maxLength={10} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wilayahId">Wilayah</Label>
            <select
              id="wilayahId"
              name="wilayahId"
              defaultValue={value?.wilayahId ?? ''}
              required
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Pilih wilayah</option>
              {wilayah.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.kode} · {item.nama}
                </option>
              ))}
            </select>
            {fieldErrors.wilayahId?.map((message) => (
              <p key={message} className="text-sm text-destructive">
                {message}
              </p>
            ))}
          </div>
          <div className="space-y-2">
            <Label htmlFor="kategoriId">Kategori Pelanggan</Label>
            <select
              id="kategoriId"
              name="kategoriId"
              defaultValue={value?.kategoriId ?? ''}
              required
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="">Pilih kategori</option>
              {kategori.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.kode} · {item.nama}
                </option>
              ))}
            </select>
            {fieldErrors.kategoriId?.map((message) => (
              <p key={message} className="text-sm text-destructive">
                {message}
              </p>
            ))}
          </div>
          <div className="space-y-2">
            <Label htmlFor="noTelp">Nomor Telepon</Label>
            <Input
              id="noTelp"
              name="noTelp"
              type="tel"
              autoComplete="tel"
              defaultValue={value?.noTelp ?? ''}
              placeholder="081234567890"
              pattern="08[0-9]{8,11}"
              minLength={10}
              maxLength={13}
              required={mode === 'create'}
            />
            {fieldErrors.noTelp?.map((message) => (
              <p key={message} className="text-sm text-destructive">
                {message}
              </p>
            ))}
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={value?.email ?? ''}
              maxLength={255}
              required={mode === 'create' || Boolean(value?.userId)}
            />
            {fieldErrors.email?.map((message) => (
              <p key={message} className="text-sm text-destructive">
                {message}
              </p>
            ))}
          </div>
          <div className="space-y-2">
            <Label htmlFor="status">Status Administrasi Pelanggan</Label>
            <select
              id="status"
              name="status"
              defaultValue={value?.status ?? PelangganStatus.AKTIF}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value={PelangganStatus.AKTIF}>Aktif</option>
              <option value={PelangganStatus.NONAKTIF}>Nonaktif</option>
              <option value={PelangganStatus.PINDAH}>Pindah</option>
            </select>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
            <Link
              href="/pelanggan"
              className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent"
            >
              <ArrowLeft className="mr-2 size-4" />
              Kembali
            </Link>
            <Button type="submit" disabled={pending}>
              <Save className="mr-2 size-4" />
              {pending ? 'Menyimpan...' : mode === 'edit' ? 'Simpan Perubahan' : 'Simpan Pelanggan'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
