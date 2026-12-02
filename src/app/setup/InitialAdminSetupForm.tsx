'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  createInitialAdminAction,
  type InitialAdminSetupState,
} from '@/server/actions/initial-admin-setup';

const initialState: InitialAdminSetupState = {};

export function InitialAdminSetupForm() {
  const [state, action, pending] = useActionState(createInitialAdminAction, initialState);

  if (state.success) {
    return (
      <div className="space-y-4 text-center">
        <p className="rounded-md bg-emerald-500/10 p-3 text-sm text-emerald-700" role="status">
          Akun Ketua berhasil dibuat. Silakan masuk menggunakan email dan kata sandi Anda.
        </p>
        <Button asChild className="w-full">
          <Link href="/login">Lanjut ke halaman masuk</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      {state.error ? (
        <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="name">Nama Ketua</Label>
        <Input id="name" name="name" autoComplete="name" maxLength={255} required />
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" maxLength={255} required />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Kata sandi</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
        />
        <p className="text-xs text-muted-foreground">Gunakan minimal 12 karakter.</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="confirmPassword">Konfirmasi kata sandi</Label>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
        />
      </div>

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? 'Membuat akun...' : 'Buat akun Ketua'}
      </Button>
    </form>
  );
}
