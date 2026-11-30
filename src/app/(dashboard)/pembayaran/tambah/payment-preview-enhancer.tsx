'use client';

import { useEffect } from 'react';

export function PaymentPreviewEnhancer() {
  useEffect(() => {
    const input = document.getElementById('nominal');
    const rows = document.querySelectorAll<HTMLTableRowElement>('#alokasiTable tr');
    const creditPreview = document.getElementById('creditPreview');
    if (!(input instanceof HTMLInputElement)) return;

    const updatePreview = () => {
      const raw = input.value.trim();
      const amount = /^\d+$/.test(raw) ? BigInt(raw) : 0n;
      let remaining = amount;

      rows.forEach((row) => {
        const remainingCell = row.querySelector<HTMLElement>('[data-sisa]');
        const allocationCell = row.querySelector<HTMLElement>('[data-akan-dibayar]');
        if (!remainingCell || !allocationCell) return;

        const outstandingRaw = remainingCell.dataset.sisa ?? '0';
        const outstanding = /^\d+$/.test(outstandingRaw) ? BigInt(outstandingRaw) : 0n;
        const allocated = remaining > 0n ? (outstanding < remaining ? outstanding : remaining) : 0n;
        allocationCell.textContent =
          allocated > 0n
            ? new Intl.NumberFormat('id-ID', {
                style: 'currency',
                currency: 'IDR',
                maximumFractionDigits: 0,
              }).format(Number(allocated))
            : '—';
        remaining -= allocated;
      });

      if (creditPreview) {
        creditPreview.textContent =
          remaining > 0n
            ? `Kredit pelanggan setelah pembayaran: ${new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(remaining))}`
            : 'Tidak ada kelebihan pembayaran.';
      }
    };

    input.addEventListener('input', updatePreview);
    updatePreview();
    return () => input.removeEventListener('input', updatePreview);
  }, []);

  return null;
}
