'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PengumumanJenis } from '@/lib/domain';
import { STATUS_LABELS } from '@/lib/domain/labels';
import { createPengumumanAction } from '@/server/actions/pengumuman';

interface FormState {
  error?: string;
  details?: Record<string, string[] | undefined>;
}

interface Option {
  id: string;
  nama: string;
}

export function PengumumanForm({ wilayah, kategori }: { wilayah: Option[]; kategori: Option[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (_previous, formData) => createPengumumanAction(formData),
    {}
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Buat Pengumuman</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          {state.error ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {state.error}
            </p>
          ) : null}

          <div>
            <Label htmlFor="judul">Judul *</Label>
            <Input id="judul" name="judul" required maxLength={255} />
            {state.details?.judul ? (
              <p className="mt-1 text-xs text-destructive">{state.details.judul[0]}</p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="konten">Konten *</Label>
            <textarea
              id="konten"
              name="konten"
              rows={4}
              required
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            />
            {state.details?.konten ? (
              <p className="mt-1 text-xs text-destructive">{state.details.konten[0]}</p>
            ) : null}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label htmlFor="jenis">Jenis *</Label>
              <select
                id="jenis"
                name="jenis"
                defaultValue={PengumumanJenis.UMUM}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {Object.values(PengumumanJenis).map((jenis) => (
                  <option key={jenis} value={jenis}>
                    {STATUS_LABELS[jenis] ?? jenis}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="prioritas">Prioritas (0-100)</Label>
              <Input
                id="prioritas"
                name="prioritas"
                type="number"
                min={0}
                max={100}
                defaultValue={0}
              />
            </div>
            <div>
              <Label htmlFor="targetWilayahId">Target Wilayah</Label>
              <select
                id="targetWilayahId"
                name="targetWilayahId"
                defaultValue=""
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Semua Wilayah</option>
                {wilayah.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="targetKategoriId">Target Kategori</Label>
              <select
                id="targetKategoriId"
                name="targetKategoriId"
                defaultValue=""
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Semua Kategori</option>
                {kategori.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="publishedAt">Jadwal Terbit (opsional)</Label>
              <Input id="publishedAt" name="publishedAt" type="datetime-local" />
            </div>
            <div>
              <Label htmlFor="expiredAt">Kedaluwarsa (opsional)</Label>
              <Input id="expiredAt" name="expiredAt" type="datetime-local" />
            </div>
          </div>

          <Button type="submit" disabled={pending} className="btn btn-primary">
            {pending ? 'Menyimpan...' : 'Simpan Pengumuman'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
