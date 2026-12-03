'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';

import { addTunggakanFollowUp } from '@/server/actions/tunggakan';

type FollowUpState = { success?: string; error?: string } | null;

export function TunggakanFollowUpForm({
  tunggakanId,
  defaultDate,
}: {
  tunggakanId: string;
  defaultDate: string;
}) {
  const submit = async (_state: FollowUpState, formData: FormData): Promise<FollowUpState> =>
    addTunggakanFollowUp(tunggakanId, formData);
  const [state, action, pending] = useActionState<FollowUpState, FormData>(submit, null);

  return (
    <form action={action} className="space-y-3 border-t pt-4">
      <h3 className="font-medium">Catat Hasil Penagihan</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          Tanggal tindak lanjut
          <input
            type="date"
            name="tanggal"
            required
            defaultValue={defaultDate}
            className="h-10 w-full rounded-md border border-input bg-background px-3"
          />
        </label>
        <label className="space-y-1 text-sm">
          Hasil komunikasi/kunjungan
          <input
            type="text"
            name="hasil"
            required
            maxLength={80}
            placeholder="Contoh: bertemu warga, tidak di rumah"
            className="h-10 w-full rounded-md border border-input bg-background px-3"
          />
        </label>
      </div>
      <label className="block space-y-1 text-sm">
        Catatan tindak lanjut
        <textarea
          name="catatan"
          required
          minLength={1}
          maxLength={2000}
          rows={3}
          placeholder="Tuliskan hasil pembicaraan, komitmen pembayaran, atau langkah berikutnya."
          className="w-full rounded-md border border-input bg-background px-3 py-2"
        />
      </label>
      {state?.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      {state?.success ? (
        <p role="status" className="text-sm text-emerald-700">
          {state.success}
        </p>
      ) : null}
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? 'Menyimpan...' : 'Simpan Tindak Lanjut'}
        </Button>
      </div>
    </form>
  );
}
