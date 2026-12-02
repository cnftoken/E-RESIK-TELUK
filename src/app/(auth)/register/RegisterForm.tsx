'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';

import { registerWargaAction } from '@/server/actions/registration';

interface Option {
  id: string;
  nama: string;
  kode?: string;
}
interface RegisterFormProps {
  categories: Option[];
  regions: Option[];
}

export function RegisterForm({ categories, regions }: RegisterFormProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setIsLoading(true);
    const form = event.currentTarget;
    try {
      const result = await registerWargaAction(new FormData(form));
      if ('success' in result) {
        setFormSuccess(result.success);
        form.reset();
      } else {
        setFormError(result.error);
      }
    } catch {
      setFormError('Pendaftaran tidak dapat diproses. Silakan coba kembali.');
    } finally {
      setIsLoading(false);
    }
  };

  if (formSuccess) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-sm text-emerald-700" role="status">
          {formSuccess}
        </p>
        <Link
          href="/login"
          className="inline-flex w-full justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          Masuk ke akun
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
      {formError ? (
        <p
          className="rounded-md bg-destructive/10 p-3 text-sm text-destructive sm:col-span-2"
          role="alert"
        >
          {formError}
        </p>
      ) : null}
      <div className="space-y-2">
        <label htmlFor="name" className="text-sm font-medium">
          Nama Lengkap
        </label>
        <input
          id="name"
          name="name"
          autoComplete="name"
          required
          maxLength={255}
          className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          disabled={isLoading}
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="nik" className="text-sm font-medium">
          NIK
        </label>
        <input
          id="nik"
          name="nik"
          inputMode="numeric"
          autoComplete="off"
          pattern="[0-9]{16}"
          minLength={16}
          maxLength={16}
          required
          className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          disabled={isLoading}
        />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <label htmlFor="alamat" className="text-sm font-medium">
          Alamat
        </label>
        <input
          id="alamat"
          name="alamat"
          autoComplete="street-address"
          required
          maxLength={1000}
          className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          disabled={isLoading}
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="rt" className="text-sm font-medium">
          RT
        </label>
        <input
          id="rt"
          name="rt"
          required
          maxLength={10}
          className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          disabled={isLoading}
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="rw" className="text-sm font-medium">
          RW
        </label>
        <input
          id="rw"
          name="rw"
          required
          maxLength={10}
          className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          disabled={isLoading}
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="wilayahId" className="text-sm font-medium">
          Wilayah
        </label>
        <select
          id="wilayahId"
          name="wilayahId"
          required
          defaultValue=""
          disabled={isLoading || regions.length === 0}
          className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="" disabled>
            Pilih wilayah
          </option>
          {regions.map((region) => (
            <option key={region.id} value={region.id}>
              {region.kode} · {region.nama}
            </option>
          ))}
        </select>
        {regions.length === 0 ? (
          <p className="text-xs text-destructive">
            Belum ada wilayah aktif. Hubungi administrator.
          </p>
        ) : null}
      </div>
      <div className="space-y-2">
        <label htmlFor="kategoriId" className="text-sm font-medium">
          Kategori Pelanggan
        </label>
        <select
          id="kategoriId"
          name="kategoriId"
          required
          defaultValue=""
          disabled={isLoading || categories.length === 0}
          className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="" disabled>
            Pilih kategori pelanggan
          </option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.nama}
            </option>
          ))}
        </select>
        {categories.length === 0 ? (
          <p className="text-xs text-destructive">
            Belum ada kategori aktif. Hubungi administrator.
          </p>
        ) : null}
      </div>
      <div className="space-y-2">
        <label htmlFor="noTelp" className="text-sm font-medium">
          Nomor Telepon
        </label>
        <input
          id="noTelp"
          name="noTelp"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="08xxxxxxxxxx"
          pattern="08[0-9]{8,11}"
          minLength={10}
          maxLength={13}
          required
          className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          disabled={isLoading}
        />
        <p className="text-xs text-muted-foreground">Nomor ini menjadi nomor pelanggan permanen.</p>
      </div>
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={255}
          className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          disabled={isLoading}
        />
        <p className="text-xs text-muted-foreground">Email digunakan sebagai identitas login.</p>
      </div>
      <div className="space-y-2">
        <label htmlFor="password" className="text-sm font-medium">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          disabled={isLoading}
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="confirmPassword" className="text-sm font-medium">
          Konfirmasi Password
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          disabled={isLoading}
        />
      </div>
      <button
        type="submit"
        disabled={isLoading || !regions.length || !categories.length}
        className="w-full rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50 sm:col-span-2"
      >
        {isLoading ? 'Membuat akun...' : 'Daftar sebagai pelanggan'}
      </button>
    </form>
  );
}
