'use client';

import { KeyRound } from 'lucide-react';
import { FormEvent, useState, useTransition } from 'react';

import { resetPasswordPelangganAction } from '@/server/actions/pengguna';

export function ResetPelangganPasswordButton({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [identityVerified, setIdentityVerified] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await resetPasswordPelangganAction(
        userId,
        password,
        confirmation,
        identityVerified
      );
      if ('error' in result) {
        setError(result.error);
        return;
      }
      setPassword('');
      setConfirmation('');
      setIdentityVerified(false);
      setMessage(
        'Password berhasil direset. Sampaikan password baru secara langsung setelah verifikasi identitas pelanggan.'
      );
      setOpen(false);
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        className="btn btn-sm btn-outline whitespace-nowrap"
        onClick={() => {
          setOpen((value) => !value);
          setError(null);
          setMessage(null);
        }}
        aria-expanded={open}
      >
        <KeyRound className="mr-1 size-3.5" />
        Reset Password
      </button>
      {open ? (
        <form onSubmit={submit} className="w-64 space-y-2 rounded-md border bg-card p-3">
          <label className="block text-xs font-medium" htmlFor={`reset-password-${userId}`}>
            Password sementara baru
          </label>
          <input
            id={`reset-password-${userId}`}
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
            disabled={pending}
          />
          <label className="block text-xs font-medium" htmlFor={`confirm-reset-password-${userId}`}>
            Konfirmasi password
          </label>
          <input
            id={`confirm-reset-password-${userId}`}
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            required
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
            disabled={pending}
          />
          <label className="flex items-start gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={identityVerified}
              onChange={(event) => setIdentityVerified(event.target.checked)}
              required
              disabled={pending}
            />
            Saya sudah memverifikasi identitas pelanggan.
          </label>
          <p className="text-xs text-muted-foreground">
            Semua sesi login pelanggan akan dicabut setelah password direset.
          </p>
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn btn-sm btn-primary"
              disabled={pending || !identityVerified}
            >
              {pending ? 'Mereset...' : 'Simpan password'}
            </button>
          </div>
        </form>
      ) : null}
      {message ? (
        <p role="status" className="max-w-64 text-xs text-emerald-700">
          {message}
        </p>
      ) : null}
    </div>
  );
}
