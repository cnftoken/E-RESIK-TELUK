'use client';

import { useState, useTransition } from 'react';

import { Button } from '@/components/ui/button';
import { StatusLayananPelanggan } from '@/lib/domain';
import { updatePelangganServiceAction } from '@/server/actions/pelanggan';

interface Props {
  pelangganId: string;
  status: StatusLayananPelanggan;
  tanggalMulaiLayanan: string;
  tanggalMulaiPenagihan: string;
  canManage: boolean;
}

const labels: Record<StatusLayananPelanggan, string> = {
  [StatusLayananPelanggan.MENUNGGU_AKTIVASI]: 'Menunggu Aktivasi',
  [StatusLayananPelanggan.AKTIF]: 'Aktif',
  [StatusLayananPelanggan.DITANGGUHKAN]: 'Ditangguhkan',
  [StatusLayananPelanggan.NONAKTIF]: 'Nonaktif',
  [StatusLayananPelanggan.PINDAH]: 'Pindah',
};

export function LayananPelangganForm({
  pelangganId,
  status,
  tanggalMulaiLayanan,
  tanggalMulaiPenagihan,
  canManage,
}: Props) {
  const [currentStatus, setCurrentStatus] = useState(status);
  const [serviceDate, setServiceDate] = useState(tanggalMulaiLayanan);
  const [billingDate, setBillingDate] = useState(tanggalMulaiPenagihan);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    setError('');
    setSuccess('');
    startTransition(async () => {
      const result = await updatePelangganServiceAction(formData);
      if ('error' in result && typeof result.error === 'string') {
        setError(result.error);
        return;
      }
      setSuccess('Status layanan berhasil diperbarui.');
      const submittedStatus = formData.get('statusLayanan');
      if (typeof submittedStatus === 'string') {
        setCurrentStatus(submittedStatus as StatusLayananPelanggan);
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <p className="text-muted-foreground">Status layanan</p>
          <p className="font-semibold">{labels[currentStatus]}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Mulai layanan</p>
          <p>{serviceDate || 'Belum ditetapkan'}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Mulai penagihan</p>
          <p>{billingDate || 'Belum ditetapkan'}</p>
        </div>
      </div>
      {canManage ? (
        <form action={submit} className="grid gap-4 border-t pt-4 sm:grid-cols-2">
          <input type="hidden" name="id" value={pelangganId} />
          <div className="space-y-2">
            <label htmlFor="statusLayanan" className="text-sm font-medium">
              Status layanan
            </label>
            <select
              id="statusLayanan"
              name="statusLayanan"
              value={currentStatus}
              onChange={(event) => setCurrentStatus(event.target.value as StatusLayananPelanggan)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {Object.values(StatusLayananPelanggan).map((value) => (
                <option key={value} value={value}>
                  {labels[value]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="tanggalMulaiLayanan" className="text-sm font-medium">
              Tanggal mulai layanan
            </label>
            <input
              id="tanggalMulaiLayanan"
              name="tanggalMulaiLayanan"
              type="date"
              value={serviceDate}
              onChange={(event) => setServiceDate(event.target.value)}
              required={currentStatus === StatusLayananPelanggan.AKTIF}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="tanggalMulaiPenagihan" className="text-sm font-medium">
              Tanggal mulai penagihan
            </label>
            <input
              id="tanggalMulaiPenagihan"
              name="tanggalMulaiPenagihan"
              type="date"
              value={billingDate}
              onChange={(event) => setBillingDate(event.target.value)}
              required={currentStatus === StatusLayananPelanggan.AKTIF}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Tagihan bulanan pertama dibuat pada periode yang tanggal awalnya sama dengan atau
              setelah tanggal ini. Tidak ada prorata otomatis.
            </p>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              {error}
            </p>
          ) : null}
          {success ? (
            <p role="status" className="text-sm text-green-700 sm:col-span-2">
              {success}
            </p>
          ) : null}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {pending ? 'Menyimpan...' : 'Simpan Status Layanan'}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
