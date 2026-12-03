'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { KeluhanKategori } from '@/lib/domain';
import { createKeluhanAction } from '@/server/actions/keluhan';

interface FormState {
  error?: string;
  details?: Record<string, string[] | undefined>;
}

interface Option {
  id: string;
  nama: string;
}

export function KeluhanForm({
  pelanggan,
  pelangganId,
  kategoriOptions,
}: {
  pelanggan?: Option[];
  pelangganId?: string;
  kategoriOptions: KeluhanKategori[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (_previous, formData) => createKeluhanAction(formData),
    {}
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ajukan Keluhan</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          {state.error ? (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {state.error}
            </p>
          ) : null}

          {pelangganId ? (
            <input type="hidden" name="pelangganId" value={pelangganId} />
          ) : (
            <div>
              <Label htmlFor="pelangganId">Pelanggan *</Label>
              <select
                id="pelangganId"
                name="pelangganId"
                required
                defaultValue=""
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="" disabled>
                  Pilih pelanggan
                </option>
                {pelanggan?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama}
                  </option>
                ))}
              </select>
              {state.details?.pelangganId ? (
                <p className="mt-1 text-xs text-destructive">{state.details.pelangganId[0]}</p>
              ) : null}
            </div>
          )}

          <div>
            <Label htmlFor="kategori">Kategori Keluhan *</Label>
            <select
              id="kategori"
              name="kategori"
              required
              defaultValue=""
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="" disabled>Pilih kategori</option>
              {kategoriOptions.map((kategori) => (
                <option key={kategori} value={kategori}>
                  {kategori === KeluhanKategori.TAGIHAN_PEMBAYARAN
                    ? 'Tagihan / Pembayaran'
                    : kategori === KeluhanKategori.PENGANGKUTAN_KEBERSIHAN
                      ? 'Pengangkutan / Kebersihan'
                      : 'Umum / Administrasi'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="judul">Judul *</Label>
            <Input id="judul" name="judul" required maxLength={255} />
            {state.details?.judul ? (
              <p className="mt-1 text-xs text-destructive">{state.details.judul[0]}</p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="deskripsi">Isi Keluhan *</Label>
            <textarea
              id="deskripsi"
              name="deskripsi"
              rows={4}
              required
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
            />
            {state.details?.deskripsi ? (
              <p className="mt-1 text-xs text-destructive">{state.details.deskripsi[0]}</p>
            ) : null}
          </div>

          <Button type="submit" disabled={pending} className="btn btn-primary">
            {pending ? 'Menyimpan...' : 'Simpan Keluhan'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
