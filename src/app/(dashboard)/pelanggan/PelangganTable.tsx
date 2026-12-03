'use client';

import { Edit, Eye, Shield } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

import { DataTable } from '@/components/ui/data-table';
import { PelangganStatus } from '@/lib/domain';
import { formatWIB } from '@/lib/wib';
import { updatePelangganStatusAction } from '@/server/actions/pelanggan';

export interface PelangganRow {
  id: string;
  nomorPelanggan: string;
  nama: string;
  nikLast4: string;
  wilayahNama: string | null;
  wilayahKode: string | null;
  kategoriNama: string | null;
  status: string;
  statusLayanan: string;
  tanggalMulaiPenagihan: string | null;
  noTelp: string | null;
  email: string | null;
  tanggalDaftar: string;
}

interface PelangganTableProps {
  rows: PelangganRow[];
  total: number;
  currentPage: number;
  pageSize: number;
  search: string;
  status: string;
  canEdit: boolean;
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    aktif: 'bg-green-100 text-green-800',
    menunggu_aktivasi: 'bg-yellow-100 text-yellow-800',
    ditangguhkan: 'bg-orange-100 text-orange-800',
    nonaktif: 'bg-red-100 text-red-800',
    menunggu_verifikasi: 'bg-yellow-100 text-yellow-800',
  };
  const labels: Record<string, string> = {
    aktif: 'Aktif',
    menunggu_aktivasi: 'Menunggu Aktivasi',
    ditangguhkan: 'Ditangguhkan',
    nonaktif: 'Nonaktif',
    menunggu_verifikasi: 'Menunggu Verifikasi',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[status] || colors.nonaktif}`}
    >
      {labels[status] || status}
    </span>
  );
}

export function PelangganTable({
  rows,
  total,
  currentPage,
  pageSize,
  search,
  status,
  canEdit,
}: PelangganTableProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function confirmDeactivate(id: string, nomor: string) {
    if (
      !confirm(
        `Nonaktifkan pelanggan ${nomor}? Akun Warga tertaut juga akan dinonaktifkan dan sesi login dicabut.`
      )
    ) {
      return;
    }

    startTransition(async () => {
      const result = await updatePelangganStatusAction(id, PelangganStatus.NONAKTIF);
      if ('error' in result) {
        window.alert(result.error);
        return;
      }
      router.refresh();
    });
  }

  const columns = [
    {
      key: 'nomorPelanggan',
      header: 'Nomor Pelanggan',
      render: (row: PelangganRow) => (
        <span className="font-mono text-sm">{row.nomorPelanggan}</span>
      ),
    },
    {
      key: 'nama',
      header: 'Nama',
      render: (row: PelangganRow) => (
        <div>
          <p className="font-medium">{row.nama}</p>
          <p className="text-xs text-muted-foreground">NIK: ****{row.nikLast4}</p>
        </div>
      ),
    },
    {
      key: 'wilayah',
      header: 'Wilayah',
      render: (row: PelangganRow) => (
        <span className="text-sm">
          {row.wilayahNama} ({row.wilayahKode})
        </span>
      ),
    },
    {
      key: 'kategori',
      header: 'Kategori',
      render: (row: PelangganRow) => row.kategoriNama,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: PelangganRow) => <StatusBadge status={row.status.toLowerCase()} />,
    },
    {
      key: 'statusLayanan',
      header: 'Layanan',
      render: (row: PelangganRow) => (
        <div className="text-sm">
          <StatusBadge status={row.statusLayanan} />
          <p className="mt-1 text-xs text-muted-foreground">
            Tagihan: {row.tanggalMulaiPenagihan ?? 'Belum ditetapkan'}
          </p>
        </div>
      ),
    },
    {
      key: 'kontak',
      header: 'Kontak',
      render: (row: PelangganRow) => (
        <div className="text-sm">
          {row.noTelp && <p>📞 {row.noTelp}</p>}
          {row.email && <p>✉️ {row.email}</p>}
        </div>
      ),
    },
    {
      key: 'tanggalDaftar',
      header: 'Tgl Daftar',
      render: (row: PelangganRow) => formatWIB(row.tanggalDaftar, 'dd MMM yyyy'),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (row: PelangganRow) => (
        <div className="flex items-center gap-2">
          <Link
            href={`/pelanggan/${row.id}`}
            className="btn btn-sm btn-ghost hover:text-primary"
            title="Lihat detail"
          >
            <Eye className="size-4" />
          </Link>
          {canEdit && (
            <Link
              href={`/pelanggan/${row.id}/edit`}
              className="btn btn-sm btn-ghost hover:text-primary"
              title="Edit"
            >
              <Edit className="size-4" />
            </Link>
          )}
          {canEdit && row.status !== PelangganStatus.NONAKTIF && (
            <button
              className="btn btn-sm btn-ghost hover:text-destructive"
              title="Nonaktifkan pelanggan"
              aria-label={`Nonaktifkan pelanggan ${row.nomorPelanggan}`}
              disabled={isPending}
              onClick={() => confirmDeactivate(row.id, row.nomorPelanggan)}
            >
              <Shield className="size-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={rows}
      keyExtractor={(row) => row.id}
      pagination={{
        page: currentPage,
        pageSize,
        total,
        onPageChange: (newPage) => {
          const params = new URLSearchParams();
          params.set('page', newPage.toString());
          if (search) params.set('search', search);
          if (status) params.set('status', status);
          window.location.href = `/pelanggan?${params.toString()}`;
        },
      }}
      emptyMessage="Belum ada pelanggan"
    />
  );
}
