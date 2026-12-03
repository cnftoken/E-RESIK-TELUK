'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PenyuluhanJenis, PenyuluhanStatus } from '@/lib/domain';
import { STATUS_LABELS } from '@/lib/domain/labels';
import {
  addActivityParticipantAction,
  createActivityAction,
  updateActivityStatusAction,
  updateAttendanceAction,
  type OperationalActionState,
} from '@/server/actions/operasional';

const initialState: OperationalActionState = {};

function Feedback({ state }: { state: OperationalActionState }) {
  if (state.error) {
    return (
      <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
        {state.error}
      </p>
    );
  }
  if (state.success) {
    return (
      <p className="rounded-md bg-green-100 px-3 py-2 text-sm text-green-900">{state.success}</p>
    );
  }
  return null;
}

export function ActivityForm({
  responsibleUsers,
}: {
  responsibleUsers: Array<{ id: string; nama: string }>;
}) {
  const [state, action, pending] = useActionState(createActivityAction, initialState);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tambah kegiatan</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          <Feedback state={state} />
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Nomor kegiatan</Label>
              <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
                Dibuat otomatis saat kegiatan disimpan.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="judul">Judul</Label>
              <Input id="judul" name="judul" maxLength={255} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="jenis">Jenis kegiatan</Label>
              <select
                id="jenis"
                name="jenis"
                required
                defaultValue={PenyuluhanJenis.EDUKASI}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                {Object.values(PenyuluhanJenis).map((jenis) => (
                  <option key={jenis} value={jenis}>
                    {STATUS_LABELS[jenis] ?? jenis}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tanggalLokal">Tanggal dan jam (WIB)</Label>
              <Input id="tanggalLokal" name="tanggalLokal" type="datetime-local" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lokasi">Lokasi</Label>
              <Input id="lokasi" name="lokasi" maxLength={255} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="penanggungJawabId">Penanggung jawab</Label>
              <select
                id="penanggungJawabId"
                name="penanggungJawabId"
                defaultValue=""
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">Pilih jika sudah ditentukan</option>
                {responsibleUsers.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.nama}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="deskripsi">Deskripsi</Label>
              <textarea
                id="deskripsi"
                name="deskripsi"
                rows={3}
                maxLength={5000}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="isPublic" />
            Tampilkan kegiatan ini di portal warga
          </label>
          <Button type="submit" disabled={pending} className="btn btn-primary">
            {pending ? 'Menyimpan...' : 'Simpan kegiatan'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function ActivityStatusForm({ id, status }: { id: string; status: string }) {
  const [state, action, pending] = useActionState(updateActivityStatusAction, initialState);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <select
        name="status"
        defaultValue={status}
        aria-label="Status kegiatan"
        className="h-9 rounded-md border bg-background px-2 text-sm"
      >
        {Object.values(PenyuluhanStatus).map((value) => (
          <option key={value} value={value}>
            {STATUS_LABELS[value] ?? value}
          </option>
        ))}
      </select>
      <Button type="submit" disabled={pending} variant="outline" size="sm">
        Perbarui status
      </Button>
      <Feedback state={state} />
    </form>
  );
}

export function ParticipantForm({
  kegiatanId,
  customers,
}: {
  kegiatanId: string;
  customers: Array<{ id: string; nama: string; nomorPelanggan: string }>;
}) {
  const [state, action, pending] = useActionState(addActivityParticipantAction, initialState);
  return (
    <form action={action} className="space-y-2 rounded-md border p-3">
      <input type="hidden" name="kegiatanId" value={kegiatanId} />
      <p className="text-sm font-medium">Tambah peserta</p>
      <div className="grid gap-2 md:grid-cols-3">
        <select
          name="pelangganId"
          defaultValue=""
          aria-label="Pilih pelanggan"
          className="h-10 rounded-md border bg-background px-3 text-sm"
        >
          <option value="">Peserta non-pelanggan</option>
          {customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.nomorPelanggan} · {customer.nama}
            </option>
          ))}
        </select>
        <Input name="nama" maxLength={255} placeholder="Nama peserta non-pelanggan" />
        <Input name="kontak" maxLength={50} placeholder="Kontak (opsional)" />
      </div>
      <p className="text-xs text-muted-foreground">
        Untuk peserta non-pelanggan, catat nama dan kontak saja. Jangan masukkan NIK.
      </p>
      <Button type="submit" disabled={pending} variant="outline" size="sm">
        Tambah peserta
      </Button>
      <Feedback state={state} />
    </form>
  );
}

export function AttendanceForm({ id, hadir }: { id: string; hadir: boolean }) {
  const [state, action, pending] = useActionState(updateAttendanceAction, initialState);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="hadir" value={(!hadir).toString()} />
      <Button type="submit" disabled={pending} variant="outline" size="sm">
        {hadir ? 'Hadir' : 'Belum hadir'}
      </Button>
      <Feedback state={state} />
    </form>
  );
}
