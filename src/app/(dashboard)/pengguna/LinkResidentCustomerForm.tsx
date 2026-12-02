'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { linkResidentCustomerAction } from '@/server/actions/pengguna';

interface CustomerOption {
  id: string;
  nama: string;
  nomorPelanggan: string;
}

export function LinkResidentCustomerForm({
  userId,
  customers,
}: {
  userId: string;
  customers: CustomerOption[];
}) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    if (!customerId) {
      setError('Pilih data pelanggan terlebih dahulu.');
      return;
    }
    if (
      !window.confirm(
        'Tautkan akun warga ke data pelanggan yang dipilih? Pastikan identitas warga sudah diverifikasi.'
      )
    ) {
      return;
    }

    setError(null);
    startTransition(async () => {
      try {
        const result = await linkResidentCustomerAction(userId, customerId);
        if ('error' in result) {
          setError(result.error);
          return;
        }
        setCustomerId('');
        router.refresh();
      } catch {
        setError('Gagal menautkan akun warga. Silakan coba kembali.');
      }
    });
  }

  return (
    <div className="flex min-w-56 flex-col gap-1">
      <div className="flex items-center gap-2">
        <select
          aria-label="Pilih pelanggan untuk akun warga"
          value={customerId}
          onChange={(event) => setCustomerId(event.target.value)}
          disabled={pending || customers.length === 0}
          className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-xs"
        >
          <option value="">
            {customers.length ? 'Pilih pelanggan...' : 'Tidak ada pelanggan tersedia'}
          </option>
          {customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.nomorPelanggan} · {customer.nama}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={submit}
          disabled={pending || !customerId}
          className="btn btn-sm btn-secondary whitespace-nowrap"
        >
          {pending ? 'Menyimpan...' : 'Tautkan'}
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
