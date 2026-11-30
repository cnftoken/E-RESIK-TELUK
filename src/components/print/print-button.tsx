'use client';

import { Printer } from 'lucide-react';

import { Button } from '@/components/ui/button';

export function PrintButton() {
  return (
    <Button onClick={() => window.print()} variant="outline" className="no-print">
      <Printer className="mr-2 size-4" />
      Cetak
    </Button>
  );
}
