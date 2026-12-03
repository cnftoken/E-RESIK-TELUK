'use client';

import { CheckCircle, Edit, Eye, XCircle } from 'lucide-react';
import Link from 'next/link';

import { DataTable } from '@/components/ui/data-table';
import { TarifStatus } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';

export interface TarifRow {
  id: string;
  kode: string;
  nama: string;
  kategoriNama: string | null;
  pengusulId: string | null;
  pengusulNama: string | null;
  penyetujuNama: string | null;
  nominal: string;
  status: string;
  berlakuMulai: string;
  berlakuSampai: string | null;
}

interface TarifTableProps {
  rows: TarifRow[];
  total: number;
  currentPage: number;
  pageSize: number;
  search: string;
  status: string;
  canEdit: boolean;
  canApprove: boolean;
  currentUserId: string;
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    draft: 'bg-gray-100 text-gray-800',
    menunggu_persetujuan: 'bg-yellow-100 text-yellow-800',
    disetujui: 'bg-green-100 text-green-800',
    ditolak: 'bg-red-100 text-red-800',
    tidak_aktif: 'bg-slate-100 text-slate-800',
  };
  const labels: Record<string, string> = {
    draft: 'Draft',
    menunggu_persetujuan: 'Menunggu Persetujuan',
    disetujui: 'Disetujui',
    ditolak: 'Ditolak',
    tidak_aktif: 'Tidak Aktif',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[status] || colors.draft}`}
    >
      {labels[status] || status}
    </span>
  );
}

async function submitTarifAction(
  id: string,
  action: 'setujui' | 'tolak',
  message: string
): Promise<void> {
  const formData = new FormData();
  const alasan = prompt(
    action === 'tolak'
      ? 'Alasan penolakan (minimal 5 karakter):'
      : 'Alasan persetujuan (minimal 5 karakter):'
  );
  if (!alasan || alasan.trim().length < 5 || alasan.trim().length > 1000) {
    window.alert('Alasan wajib diisi antara 5 sampai 1000 karakter.');
    return;
  }
  formData.set('alasan', alasan.trim());
  if (action === 'setujui' && !confirm(message)) {
    return;
  }

  try {
    const response = await fetch(`/api/tarif/${id}/${action}`, {
      method: 'POST',
      body: formData,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      const result = (await response.json()) as { error?: string };
      window.alert(result.error ?? 'Permintaan tarif gagal diproses.');
      return;
    }
    window.location.assign(`/tarif/${id}`);
  } catch (error) {
    window.alert(error instanceof Error ? error.message : 'Permintaan tarif gagal diproses.');
  }
}

export function TarifTable({
  rows,
  total,
  currentPage,
  pageSize,
  search,
  status,
  canEdit,
  canApprove,
  currentUserId,
}: TarifTableProps) {
  const columns = [
    {
      key: 'kode',
      header: 'Kode',
      render: (row: TarifRow) => <span className="font-mono text-sm">{row.kode}</span>,
    },
    {
      key: 'nama',
      header: 'Nama Tarif',
      render: (row: TarifRow) => <span className="font-medium">{row.nama}</span>,
    },
    {
      key: 'kategori',
      header: 'Kategori',
      render: (row: TarifRow) => row.kategoriNama ?? '-',
    },
    {
      key: 'pengusul',
      header: 'Pengusul',
      render: (row: TarifRow) => row.pengusulNama ?? '-',
    },
    {
      key: 'penyetuju',
      header: 'Pemberi Keputusan',
      render: (row: TarifRow) => row.penyetujuNama ?? '-',
    },
    {
      key: 'nominal',
      header: 'Nominal',
      render: (row: TarifRow) => (
        <span className="text-right font-mono">{formatRupiah(BigInt(row.nominal))}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: TarifRow) => <StatusBadge status={row.status.toLowerCase()} />,
    },
    {
      key: 'berlakuMulai',
      header: 'Berlaku Mulai',
      render: (row: TarifRow) => formatWIB(row.berlakuMulai, 'dd MMM yyyy'),
    },
    {
      key: 'actions',
      header: 'Aksi',
      render: (row: TarifRow) => (
        <div className="flex items-center gap-2">
          <Link
            href={`/tarif/${row.id}`}
            className="btn btn-sm btn-ghost hover:text-primary"
            title="Lihat detail"
          >
            <Eye className="size-4" />
          </Link>
          {canEdit && (row.status === TarifStatus.DRAFT || row.status === TarifStatus.DITOLAK) && (
            <Link
              href={`/tarif/${row.id}/edit`}
              className="btn btn-sm btn-ghost hover:text-primary"
              title="Edit"
            >
              <Edit className="size-4" />
            </Link>
          )}
          {canApprove &&
            row.status === TarifStatus.MENUNGGU_PERSETUJUAN &&
            row.pengusulId !== currentUserId && (
              <>
                <button
                  className="btn btn-sm btn-ghost hover:text-green-600"
                  title="Setujui"
                  onClick={() => submitTarifAction(row.id, 'setujui', 'Setujui tarif ini?')}
                >
                  <CheckCircle className="size-4 text-green-600" />
                </button>
                <button
                  className="btn btn-sm btn-ghost hover:text-red-600"
                  title="Tolak"
                  onClick={() =>
                    submitTarifAction(row.id, 'tolak', 'Tolak tarif ini? Wajib isi alasan.')
                  }
                >
                  <XCircle className="size-4 text-red-600" />
                </button>
              </>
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
          window.location.href = `/tarif?${params.toString()}`;
        },
      }}
      emptyMessage="Belum ada tarif"
    />
  );
}
