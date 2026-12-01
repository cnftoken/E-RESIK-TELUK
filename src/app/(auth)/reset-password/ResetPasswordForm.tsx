'use client';

import { FormEvent, useState } from 'react';

import { resetPasswordAction } from '@/server/actions/auth';

interface ResetPasswordFormProps {
  initialToken?: string;
}

export function ResetPasswordForm({ initialToken }: ResetPasswordFormProps) {
  const [token, _setToken] = useState(initialToken ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setIsLoading(true);

    if (password !== confirmPassword) {
      setFormError('Konfirmasi kata sandi tidak cocok');
      setIsLoading(false);
      return;
    }

    const formData = new FormData(e.target as HTMLFormElement);
    formData.set('token', token);

    try {
      const result = await resetPasswordAction(formData);

      if (result?.success) {
        setFormSuccess(result.success);
        setPassword('');
        setConfirmPassword('');
      } else {
        setFormError(result?.error || 'Gagal mengubah kata sandi');
      }
    } catch {
      setFormError('Tidak dapat mengubah kata sandi. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" id="resetPasswordForm">
      {formError && (
        <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">
          {formError}
        </div>
      )}
      {formSuccess && (
        <div className="rounded-md bg-green-100 p-3 text-sm text-green-800" role="status">
          {formSuccess}
        </div>
      )}

      {!token && (
        <div className="bg-warning/10 text-warning rounded-md p-3 text-sm" role="alert">
          Token reset tidak ditemukan. Silakan gunakan link dari email reset kata sandi.
        </div>
      )}

      <input type="hidden" name="token" value={token} />

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Kata Sandi Baru</label>
        <input
          type="password"
          name="password"
          required
          autoComplete="new-password"
          minLength={8}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          onChange={(e) => setPassword(e.target.value)}
          disabled={isLoading || !token}
        />
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Konfirmasi Kata Sandi</label>
        <input
          type="password"
          name="confirmPassword"
          required
          autoComplete="new-password"
          minLength={8}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          onChange={(e) => setConfirmPassword(e.target.value)}
          disabled={isLoading || !token}
        />
      </div>

      <div className="space-y-2">
        <button
          type="submit"
          disabled={isLoading || !token || password !== confirmPassword}
          className="flex w-full justify-center rounded-md border border-transparent bg-primary px-6 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
        >
          {isLoading ? 'Mengubah...' : 'Ubah Kata Sandi'}
        </button>
      </div>
    </form>
  );
}
