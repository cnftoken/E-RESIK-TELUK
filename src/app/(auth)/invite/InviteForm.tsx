'use client';

import { FormEvent, useState } from 'react';

import { UserRole } from '@/lib/domain';
import { inviteUserAction } from '@/server/actions/auth';

export function InviteForm() {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState(UserRole.WARGA);
  const [wilayahId, setWilayahId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const roleOptions = [
    { value: UserRole.KETUA, label: 'Ketua' },
    { value: UserRole.SEKRETARIS, label: 'Sekretaris' },
    { value: UserRole.BENDAHARA, label: 'Bendahara' },
    { value: UserRole.SEKSI_IURAN, label: 'Seksi Iuran' },
    { value: UserRole.SEKSI_OPERASIONAL, label: 'Seksi Operasional' },
    { value: UserRole.SEKSI_PENYULUHAN, label: 'Seksi Penyuluhan' },
    { value: UserRole.WARGA, label: 'Warga' },
  ];

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setIsLoading(true);

    const formData = new FormData(e.target as HTMLFormElement);

    try {
      const result = await inviteUserAction(formData);

      if (result?.success) {
        setFormSuccess(result.success);
        setEmail('');
        setWilayahId('');
      } else {
        setFormError(result?.error || 'Gagal mengirim undangan');
      }
    } catch {
      setFormError('Tidak dapat mengirim undangan. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" id="inviteForm">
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
        <label className="block text-sm font-medium text-foreground">Peran</label>
        <select
          name="role"
          required
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          onChange={(e) => setRole(e.target.value as UserRole)}
          defaultValue={role}
          disabled={isLoading}
        >
          {roleOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-foreground">Wilayah (Opsional)</label>
        <input
          type="text"
          name="wilayahId"
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          placeholder="ID wilayah (uuid)"
          onChange={(e) => setWilayahId(e.target.value)}
          defaultValue={wilayahId}
          disabled={isLoading}
        />
        <p className="text-xs text-muted-foreground">
          Kosongkan jika pengguna tidak terbatas pada wilayah tertentu
        </p>
      </div>

      <div className="space-y-2">
        <button
          type="submit"
          disabled={isLoading}
          className="flex w-full justify-center rounded-md border border-transparent bg-primary px-6 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
        >
          {isLoading ? 'Mengirim...' : 'Kirim Undangan'}
        </button>
      </div>
    </form>
  );
}
