'use client';

import { FormEvent, useState } from 'react';

import { canInviteRole, UserRole } from '@/lib/domain';
import { inviteUserAction } from '@/server/actions/auth';

export function InviteForm({
  actorRole,
}: {
  actorRole: string;
}) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState(UserRole.SEKSI_IURAN);
  const [wilayahId, setWilayahId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [invitationUrl, setInvitationUrl] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const roleOptions = [
    { value: UserRole.PELINDUNG, label: 'Pelindung' },
    { value: UserRole.KETUA, label: 'Ketua' },
    { value: UserRole.SEKRETARIS, label: 'Sekretaris' },
    { value: UserRole.BENDAHARA, label: 'Bendahara' },
    { value: UserRole.SEKSI_IURAN, label: 'Seksi Iuran' },
    { value: UserRole.SEKSI_OPERASIONAL, label: 'Seksi Operasional' },
    { value: UserRole.SEKSI_PENYULUHAN, label: 'Seksi Penyuluhan' },
    { value: UserRole.WARGA, label: 'Warga' },
  ].filter((option) => option.value !== UserRole.WARGA && canInviteRole(actorRole, option.value));

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setInvitationUrl(null);
    setCopyStatus(null);
    setIsLoading(true);

    const formData = new FormData(e.target as HTMLFormElement);

    try {
      const result = await inviteUserAction(formData);

      if (result?.success) {
        setFormSuccess(result.success);
        setInvitationUrl(result.invitationUrl ?? null);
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

  const copyInvitation = async () => {
    if (!invitationUrl) return;
    try {
      await navigator.clipboard.writeText(invitationUrl);
      setCopyStatus('Tautan berhasil disalin.');
    } catch {
      setCopyStatus('Tidak dapat menyalin otomatis. Salin tautan dari kolom di atas.');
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
        <div className="space-y-3 rounded-md bg-green-100 p-3 text-sm text-green-800" role="status">
          <p>{formSuccess}</p>
          {invitationUrl ? (
            <div className="space-y-2">
              <label className="block font-medium" htmlFor="invitationUrl">
                Tautan undangan
              </label>
              <input
                id="invitationUrl"
                readOnly
                value={invitationUrl}
                className="w-full rounded-md border border-green-300 bg-white px-3 py-2 text-xs text-slate-800"
              />
              <button
                type="button"
                onClick={copyInvitation}
                className="rounded-md border border-green-700 px-3 py-1.5 font-medium text-green-900 hover:bg-green-200"
              >
                Salin tautan
              </button>
              {copyStatus ? <p>{copyStatus}</p> : null}
            </div>
          ) : null}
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
          value={role}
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
          value={wilayahId}
          disabled={isLoading}
        />
        <p className="text-xs text-muted-foreground">
          Kosongkan jika pengguna tidak terbatas pada wilayah tertentu
        </p>
      </div>

      <div className="space-y-2">
        <button
          type="submit"
          disabled={isLoading || roleOptions.length === 0}
          className="flex w-full justify-center rounded-md border border-transparent bg-primary px-6 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
        >
          {isLoading ? 'Mengirim...' : 'Kirim Undangan'}
        </button>
      </div>
    </form>
  );
}
