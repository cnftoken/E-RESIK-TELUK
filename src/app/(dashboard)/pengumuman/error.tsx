'use client';

import { AlertTriangle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function PengumumanError({ reset }: { error: Error; reset: () => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-destructive">
          <AlertTriangle className="size-5" />
          Gagal memuat pengumuman
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Terjadi kesalahan saat memuat data pengumuman. Coba lagi beberapa saat lagi.
        </p>
        <Button type="button" onClick={() => reset()} className="btn btn-primary">
          Coba Lagi
        </Button>
      </CardContent>
    </Card>
  );
}
