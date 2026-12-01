'use client';

import { useState } from 'react';

type ExportFormat = 'csv' | 'xlsx' | 'pdf';

interface Props {
  periode: string;
  tanggalMulai: string;
  tanggalSelesai: string;
}

interface JobStatus {
  status: string;
  downloadUrl: string | null;
  error: string | null;
}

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
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [message, setMessage] = useState('');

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
      return false;
    }

    const fileResponse = await fetch(status.downloadUrl, { cache: 'no-store' });
    if (!fileResponse.ok) throw new Error(await readError(fileResponse));
    const blob = await fileResponse.blob();
    const extension = blob.type.includes('pdf') ? 'pdf' : blob.type.includes('spreadsheet') ? 'xlsx' : 'csv';
    saveBlob(blob, `laporan-${periode}.${extension}`);
    setMessage('Ekspor selesai. Tautan unduhan berlaku selama 24 jam.');
    setActiveJobId(null);
    return true;
  }

  async function exportReport(format: ExportFormat) {
    setBusy(true);
    setMessage('');
    setActiveJobId(null);
    try {
      const response = await fetch('/api/laporan/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ format, periode, tanggalMulai, tanggalSelesai }),
      });

      if (response.status === 202) {
        const job = (await response.json()) as { jobId: string };
        setActiveJobId(job.jobId);
        setMessage('Ekspor besar masuk antrean. Pemrosesan sedang dimulai.');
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
    } finally {
      setBusy(false);
    }
  }

  async function checkJob() {
    if (!activeJobId) return;
    setBusy(true);
    try {
      const statusResponse = await fetch(`/api/laporan/export/jobs/${activeJobId}`, {
        cache: 'no-store',
      });
      if (!statusResponse.ok) throw new Error(await readError(statusResponse));
      const status = (await statusResponse.json()) as JobStatus;
      if (status.status === 'queued') {
        const processResponse = await fetch(
          `/api/laporan/export/jobs/${activeJobId}/process`,
          { method: 'POST' }
        );
        if (!processResponse.ok) throw new Error(await readError(processResponse));
      }
      await downloadJob(activeJobId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Status ekspor tidak dapat diperiksa.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 space-y-2">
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
        {activeJobId && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void checkJob()}
            className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
          >
            Periksa status ekspor
          </button>
        )}
      </div>
      {message && (
        <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
          {message}
        </p>
      )}
    </div>
  );
}
