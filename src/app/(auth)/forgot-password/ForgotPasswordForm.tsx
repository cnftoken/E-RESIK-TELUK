'use client';

import { FormEvent, useState } from 'react';

import { sendResetPasswordAction } from '@/server/actions/auth';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setIsLoading(true);

    const formData = new FormData(e.target as HTMLFormElement);

    try {
      const result = await sendResetPasswordAction(formData);

      if (result?.success) {
        setFormSuccess(result.success);
        setEmail('');
      } else {
        setFormError(result?.error || 'Gagal mengirim instruksi reset');
      }
    } catch {
      setFormError('Tidak dapat mengirim instruksi reset. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" id="forgotPasswordForm">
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

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Email</label>
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          onChange={(e) => setEmail(e.target.value)}
          defaultValue={email}
          disabled={isLoading}
        />
      </div>

      <div className="space-y-2">
        <button
          type="submit"
          disabled={isLoading}
          className="flex w-full justify-center rounded-md border border-transparent bg-primary px-6 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
        >
          {isLoading ? 'Mengirim...' : 'Kirim Instruksi Reset'}
        </button>
      </div>
    </form>
  );
}
