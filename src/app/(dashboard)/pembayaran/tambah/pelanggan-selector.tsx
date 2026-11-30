'use client';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface PelangganOption {
  id: string;
  nama: string;
  nomorPelanggan: string;
}

interface PelangganSelectorProps {
  pelanggan: PelangganOption[];
  selectedId?: string;
}

export function PelangganSelector({ pelanggan, selectedId }: PelangganSelectorProps) {
  return (
    <Select
      name="pelangganId"
      required
      defaultValue={selectedId}
      onValueChange={(value) => {
        window.location.assign(`/pembayaran/tambah?pelanggan=${encodeURIComponent(value)}`);
      }}
    >
      <SelectTrigger>
        <SelectValue placeholder="Pilih pelanggan" />
      </SelectTrigger>
      <SelectContent>
        {pelanggan.map((item) => (
          <SelectItem key={item.id} value={item.id}>
            {item.nama} ({item.nomorPelanggan})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
