'use client';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface CustomerOption {
  id: string;
  nama: string;
  nomorPelanggan: string;
}

export function SetoranCustomerFilter({
  customers,
  selectedId,
}: {
  customers: CustomerOption[];
  selectedId?: string;
}) {
  return (
    <Select
      value={selectedId ?? '__all__'}
      onValueChange={(value) => {
        window.location.assign(
          `/setoran/tambah${value !== '__all__' ? `?pelanggan=${encodeURIComponent(value)}` : ''}`
        );
      }}
    >
      <SelectTrigger>
        <SelectValue placeholder="Pilih pelanggan (opsional)" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="__all__">Semua Pelanggan</SelectItem>
        {customers.map((customer) => (
          <SelectItem key={customer.id} value={customer.id}>
            {customer.nomorPelanggan} - {customer.nama}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
