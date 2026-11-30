'use client';

import { RotateCcw } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface CancelPaymentFormProps {
  paymentId: string;
  fullWidth?: boolean;
}

export function CancelPaymentForm({ paymentId, fullWidth = false }: CancelPaymentFormProps) {
  return (
    <form
      action={`/api/pembayaran/${paymentId}/batalkan`}
      method="POST"
      onSubmit={(event) => {
        event.preventDefault();
        const reason = window.prompt('Alasan pembatalan (minimal 5 karakter):');
        if (!reason || reason.trim().length < 5) return;
        if (
          !window.confirm('Yakin membatalkan pembayaran? Saldo tagihan dan kredit akan direversal.')
        ) {
          return;
        }

        const form = event.currentTarget;
        let input = form.querySelector<HTMLInputElement>('input[name="alasan"]');
        if (!input) {
          input = document.createElement('input');
          input.type = 'hidden';
          input.name = 'alasan';
          form.appendChild(input);
        }
        input.value = reason.trim();
        form.submit();
      }}
    >
      <Button type="submit" variant="destructive" className={fullWidth ? 'w-full' : undefined}>
        <RotateCcw className="mr-2 size-4" />
        Batalkan Pembayaran
      </Button>
    </form>
  );
}
