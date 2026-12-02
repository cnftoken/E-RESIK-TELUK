'use client';

import { useRouter, useSearchParams } from 'next/navigation';

import type { WilayahOption } from '@/server/services/dashboard';

interface DashboardFiltersProps {
  isFieldOfficer: boolean;
  wilayahList: WilayahOption[];
  selectedWilayah: string;
  selectedPeriode: string;
  currentPeriod: string;
  periodOptions: string[];
}

export function DashboardFilters({
  isFieldOfficer,
  wilayahList,
  selectedWilayah,
  selectedPeriode,
  currentPeriod,
  periodOptions,
}: DashboardFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function updateFilter(key: 'wilayahId' | 'periode', value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    const query = params.toString();
    router.replace(query ? `/dashboard?${query}` : '/dashboard');
  }

  return (
    <div className="flex flex-col items-end gap-3 sm:flex-row sm:items-center">
      {isFieldOfficer ? (
        <div className="text-sm text-muted-foreground">
          Wilayah:{' '}
          <span className="font-medium text-foreground">
            {wilayahList[0]?.nama ?? 'Belum ditetapkan'}
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <label className="text-sm text-muted-foreground" htmlFor="wilayah-filter">
            Wilayah:
          </label>
          <select
            id="wilayah-filter"
            className="rounded-md border border-input bg-background px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
            onChange={(event) => updateFilter('wilayahId', event.target.value)}
            defaultValue={selectedWilayah}
          >
            <option value="">Semua Wilayah</option>
            {wilayahList.map((item) => (
              <option key={item.id} value={item.id}>
                {item.kode} - {item.nama}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="flex items-center gap-2">
        <label className="text-sm text-muted-foreground" htmlFor="periode-filter">
          Periode:
        </label>
        <select
          id="periode-filter"
          className="rounded-md border border-input bg-background px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
          onChange={(event) => updateFilter('periode', event.target.value)}
          defaultValue={selectedPeriode}
        >
          {periodOptions.map((period) => (
            <option key={period} value={period}>
              {period}
              {period === currentPeriod ? ' (saat ini)' : ''}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
