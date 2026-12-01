'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';

import { acceptInvitationAction } from '@/server/actions/auth';

export function AcceptInvitationForm({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await acceptInvitationAction(new FormData(event.currentTarget));
      if (result?.success) {
        setSuccess(true);
      } else {
        setError(result?.error ?? 'Gagal menerima undangan.');
      }
    } catch {
      setError('Tidak dapat menerima undangan. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-sm text-emerald-700" role="status">
          Undangan diterima. Akun Anda sudah aktif.
        </p>
        <Link
          href="/login"
          className="inline-flex w-full justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          Masuk
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error ? (
        <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <input type="hidden" name="token" value={token} />
      <div className="space-y-2">
        <label htmlFor="name" className="text-sm font-medium">
          Nama lengkap
        </label>
        <input
          id="name"
          name="name"
          autoComplete="name"
          required
          maxLength={255}
          className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          disabled={loading}
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="password" className="text-sm font-medium">
          Kata sandi
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          disabled={loading}
        />
      </div>
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
      >
        {loading ? 'Memproses...' : 'Aktifkan akun'}
      </button>
    </form>
  );
}
