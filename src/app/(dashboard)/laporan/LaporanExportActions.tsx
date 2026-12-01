'use client';

import { useEffect, useState } from 'react';

type ExportFormat = 'csv' | 'xlsx' | 'pdf';

interface Props {
  periode: string;
  tanggalMulai: string;
  tanggalSelesai: string;
}

interface JobStatus {
  id: string;
  status: string;
  downloadUrl: string | null;
  filename?: string | null;
  error: string | null;
}

interface ExportJobSummary {
  id: string;
  format: ExportFormat;
  status: string;
  rowCount: number;
  filename: string | null;
  expiresAt: string | null;
  downloadUrl: string | null;
}

const STATUS_LABELS: Record<string, string> = {
  queued: 'Menunggu',
  processing: 'Diproses',
  completed: 'Selesai',
  failed: 'Gagal',
  expired: 'Kedaluwarsa',
};

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

async function readError(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as { error?: string; message?: string };
    return payload.error ?? payload.message ?? 'Ekspor gagal diproses.';
  } catch {
    return 'Ekspor gagal diproses.';
  }
}

export function LaporanExportActions({ periode, tanggalMulai, tanggalSelesai }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [jobs, setJobs] = useState<ExportJobSummary[]>([]);

  async function refreshJobs() {
    const response = await fetch('/api/laporan/export/jobs', { cache: 'no-store' });
    if (!response.ok) throw new Error(await readError(response));
    const result = (await response.json()) as { jobs: ExportJobSummary[] };
    setJobs(result.jobs);
  }

  useEffect(() => {
    let mounted = true;
    fetch('/api/laporan/export/jobs', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error(await readError(response));
        return (await response.json()) as { jobs: ExportJobSummary[] };
      })
      .then((result) => {
        if (mounted) setJobs(result.jobs);
      })
      .catch((error: unknown) => {
        if (mounted) {
          setMessage(error instanceof Error ? error.message : 'Riwayat ekspor tidak dapat dimuat.');
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  async function downloadJob(jobId: string) {
    const statusResponse = await fetch(`/api/laporan/export/jobs/${jobId}`, {
      cache: 'no-store',
    });
    if (!statusResponse.ok) throw new Error(await readError(statusResponse));
    const status = (await statusResponse.json()) as JobStatus;

    if (status.status === 'failed') throw new Error(status.error ?? 'Ekspor gagal diproses.');
    if (status.status === 'expired') throw new Error('Tautan unduhan ekspor sudah kedaluwarsa.');
    if (status.status !== 'completed' || !status.downloadUrl) {
      setMessage('Ekspor masih diproses. Periksa status kembali beberapa saat lagi.');
      await refreshJobs();
      return false;
    }

    const fileResponse = await fetch(status.downloadUrl, { cache: 'no-store' });
    if (!fileResponse.ok) throw new Error(await readError(fileResponse));
    const blob = await fileResponse.blob();
    const extension = blob.type.includes('pdf')
      ? 'pdf'
      : blob.type.includes('spreadsheet')
        ? 'xlsx'
        : 'csv';
    saveBlob(blob, status.filename ?? `laporan-${periode}.${extension}`);
    setMessage('Ekspor selesai. Tautan unduhan berlaku selama 24 jam.');
    await refreshJobs();
    return true;
  }

  async function exportReport(format: ExportFormat) {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/laporan/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ format, periode, tanggalMulai, tanggalSelesai }),
      });

      if (response.status === 202) {
        const job = (await response.json()) as { jobId: string };
        setMessage('Ekspor besar masuk antrean. Pemrosesan sedang dimulai.');
        await refreshJobs();
        const processResponse = await fetch(`/api/laporan/export/jobs/${job.jobId}/process`, {
          method: 'POST',
        });
        if (!processResponse.ok) throw new Error(await readError(processResponse));
        await downloadJob(job.jobId);
        return;
      }

      if (!response.ok) throw new Error(await readError(response));
      const blob = await response.blob();
      saveBlob(blob, `laporan-${periode}.${format}`);
      setMessage('Berkas laporan berhasil dibuat.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Ekspor gagal diproses.');
      await refreshJobs().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  async function checkJob(jobId: string) {
    setBusy(true);
    try {
      const statusResponse = await fetch(`/api/laporan/export/jobs/${jobId}`, {
        cache: 'no-store',
      });
      if (!statusResponse.ok) throw new Error(await readError(statusResponse));
      const status = (await statusResponse.json()) as JobStatus;
      if (status.status === 'queued' || status.status === 'processing') {
        const processResponse = await fetch(`/api/laporan/export/jobs/${jobId}/process`, {
          method: 'POST',
        });
        if (!processResponse.ok) throw new Error(await readError(processResponse));
      }
      await downloadJob(jobId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Status ekspor tidak dapat diperiksa.');
      await refreshJobs().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap gap-2">
        {(['csv', 'xlsx', 'pdf'] as const).map((format) => (
          <button
            key={format}
            type="button"
            disabled={busy}
            onClick={() => void exportReport(format)}
            className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            Ekspor {format.toUpperCase()}
          </button>
        ))}
      </div>
      {message && (
        <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
          {message}
        </p>
      )}
      {jobs.length > 0 && (
        <div className="space-y-2 rounded-md border p-3">
          <h3 className="text-sm font-medium">Riwayat ekspor terbaru</h3>
          <ul className="space-y-2">
            {jobs.map((job) => (
              <li
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <span>
                  {job.format.toUpperCase()} · {job.rowCount} baris ·{' '}
                  {STATUS_LABELS[job.status] ?? job.status}
                </span>
                {job.status === 'completed' && job.downloadUrl ? (
                  <a
                    href={job.downloadUrl}
                    className="font-medium underline underline-offset-4"
                  >
                    Unduh
                  </a>
                ) : ['queued', 'processing'].includes(job.status) ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void checkJob(job.id)}
                    className="font-medium underline underline-offset-4 disabled:opacity-50"
                  >
                    Periksa status
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Tautan unduhan privat berlaku selama 24 jam setelah ekspor selesai.
          </p>
        </div>
      )}
    </div>
  );
}
