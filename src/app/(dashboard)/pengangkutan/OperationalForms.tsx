'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { KendalaOperasionalStatus, PengangkutanRealisasiStatus } from '@/lib/domain';
import { STATUS_LABELS } from '@/lib/domain/labels';
import {
  assignFieldStaffRegionAction,
  assignRouteRegionAction,
  assignVehicleRegionAction,
  createFieldStaffAction,
  createIssueAction,
  createRouteAction,
  createScheduleAction,
  createVehicleAction,
  publishScheduleAction,
  recordRealizationAction,
  setOperationalAssetActiveAction,
  updateIssueAction,
  type OperationalActionState,
} from '@/server/actions/operasional';

const initialState: OperationalActionState = {};

type Option = { id: string; nama: string };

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

export function RouteForm({ wilayah }: { wilayah: Option[] }) {
  const [state, action, pending] = useActionState(createRouteAction, initialState);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tambah rute</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-3">
          <Feedback state={state} />
          <div className="grid gap-3 md:grid-cols-2">
            <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
              Kode rute dibuat otomatis saat disimpan.
            </p>
            <Input name="nama" placeholder="Nama rute" maxLength={255} required />
            <select
              name="wilayahId"
              required
              defaultValue=""
              className="h-10 rounded-md border bg-background px-3 text-sm"
            >
              <option value="" disabled>
                Pilih wilayah
              </option>
              {wilayah.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.nama}
                </option>
              ))}
            </select>
            <Input name="deskripsi" placeholder="Deskripsi" maxLength={2000} />
          </div>
          <Button type="submit" disabled={pending} className="btn btn-primary">
            Tambah rute
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function RouteRegionForm({
  id,
  wilayahId,
  wilayah,
}: {
  id: string;
  wilayahId: string | null;
  wilayah: Option[];
}) {
  const [state, action, pending] = useActionState(assignRouteRegionAction, initialState);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <select
        name="wilayahId"
        required
        defaultValue={wilayahId ?? ''}
        aria-label="Wilayah rute"
        className="h-9 rounded-md border bg-background px-2 text-xs"
      >
        <option value="" disabled>
          Pilih wilayah
        </option>
        {wilayah.map((row) => (
          <option key={row.id} value={row.id}>
            {row.nama}
          </option>
        ))}
      </select>
      <Button type="submit" disabled={pending} variant="outline" size="sm">
        Tetapkan wilayah
      </Button>
      <Feedback state={state} />
    </form>
  );
}

export function VehicleForm({ wilayah }: { wilayah: Option[] }) {
  const [state, action, pending] = useActionState(createVehicleAction, initialState);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tambah kendaraan</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-3">
          <Feedback state={state} />
          <div className="grid gap-3 md:grid-cols-2">
            <Input name="nomorPolisi" placeholder="Nomor polisi" maxLength={20} required />
            <Input name="jenis" placeholder="Jenis kendaraan" maxLength={100} required />
            <Input name="kapasitas" type="number" min={1} placeholder="Kapasitas (opsional)" />
            <select
              name="wilayahId"
              required
              defaultValue=""
              className="h-10 rounded-md border bg-background px-3 text-sm"
            >
              <option value="" disabled>
                Pilih wilayah kendaraan
              </option>
              {wilayah.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.nama}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" disabled={pending} className="btn btn-primary">
            Tambah kendaraan
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function VehicleRegionForm({
  id,
  wilayahId,
  wilayah,
}: {
  id: string;
  wilayahId: string | null;
  wilayah: Option[];
}) {
  const [state, action, pending] = useActionState(assignVehicleRegionAction, initialState);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <select
        name="wilayahId"
        required
        defaultValue={wilayahId ?? ''}
        aria-label="Wilayah kendaraan"
        className="h-9 rounded-md border bg-background px-2 text-xs"
      >
        <option value="" disabled>
          Pilih wilayah
        </option>
        {wilayah.map((row) => (
          <option key={row.id} value={row.id}>
            {row.nama}
          </option>
        ))}
      </select>
      <Button type="submit" disabled={pending} variant="outline" size="sm">
        Tetapkan wilayah
      </Button>
      <Feedback state={state} />
    </form>
  );
}

export function FieldStaffForm({ wilayah }: { wilayah: Option[] }) {
  const [state, action, pending] = useActionState(createFieldStaffAction, initialState);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Tambah petugas lapangan</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-3">
          <Feedback state={state} />
          <div className="grid gap-3 md:grid-cols-3">
            <Input name="nama" placeholder="Nama petugas" maxLength={255} required />
            <Input name="kontak" placeholder="Kontak (opsional)" maxLength={50} />
            <select
              name="wilayahId"
              required
              defaultValue=""
              className="h-10 rounded-md border bg-background px-3 text-sm"
            >
              <option value="" disabled>
                Pilih wilayah
              </option>
              {wilayah.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.nama}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" disabled={pending} className="btn btn-primary">
            Tambah petugas
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function AssetActiveForm({
  kind,
  id,
  aktif,
}: {
  kind: 'rute' | 'kendaraan' | 'petugas_lapangan';
  id: string;
  aktif: boolean;
}) {
  const [state, action, pending] = useActionState(setOperationalAssetActiveAction, initialState);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="aktif" value={(!aktif).toString()} />
      <Button type="submit" disabled={pending} variant="outline" size="sm">
        {aktif ? 'Nonaktifkan' : 'Aktifkan'}
      </Button>
      <Feedback state={state} />
    </form>
  );
}

export function ScheduleForm({
  wilayah,
  routes,
  vehicles,
  staff,
}: {
  wilayah: Option[];
  routes: Array<Option & { kode: string; wilayahId: string | null }>;
  vehicles: Array<{ id: string; nomorPolisi: string; jenis: string }>;
  staff: Option[];
}) {
  const [state, action, pending] = useActionState(createScheduleAction, initialState);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Buat jadwal pengangkutan manual</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          <Feedback state={state} />
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Nomor jadwal</Label>
              <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
                Dibuat otomatis saat jadwal disimpan.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tanggalLokal">Tanggal dan jam (WIB)</Label>
              <Input id="tanggalLokal" name="tanggalLokal" type="datetime-local" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="wilayahId">Wilayah</Label>
              <select
                id="wilayahId"
                name="wilayahId"
                required
                defaultValue=""
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="" disabled>
                  Pilih wilayah
                </option>
                {wilayah.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.nama}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ruteId">Rute</Label>
              <select
                id="ruteId"
                name="ruteId"
                required
                defaultValue=""
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="" disabled>
                  Pilih rute
                </option>
                {routes.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.kode} · {row.nama}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="kendaraanId">Kendaraan aktif</Label>
              <select
                id="kendaraanId"
                name="kendaraanId"
                required
                defaultValue=""
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="" disabled>
                  Pilih kendaraan
                </option>
                {vehicles.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.nomorPolisi} · {row.jenis}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="frekuensi">Frekuensi (opsional)</Label>
              <Input
                id="frekuensi"
                name="frekuensi"
                maxLength={80}
                placeholder="Contoh: setiap Senin"
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="catatan">Catatan</Label>
              <Input id="catatan" name="catatan" maxLength={2000} />
            </div>
          </div>
          {staff.length ? (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Petugas lapangan</legend>
              <div className="flex flex-wrap gap-3">
                {staff.map((row) => (
                  <label key={row.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="petugasIds" value={row.id} />
                    {row.nama}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : (
            <p className="text-sm text-muted-foreground">
              Tambahkan petugas lapangan sebelum membuat jadwal.
            </p>
          )}
          <Button
            type="submit"
            disabled={pending || !routes.length || !vehicles.length}
            className="btn btn-primary"
          >
            Simpan sebagai draf
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function PublishScheduleForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(publishScheduleAction, initialState);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <Feedback state={state} />
      <Button type="submit" disabled={pending} variant="outline" size="sm">
        Terbitkan
      </Button>
    </form>
  );
}

export function RealizationForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(recordRealizationAction, initialState);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={id} />
      <div>
        <Label htmlFor={`realization-${id}`}>Realisasi</Label>
        <select
          id={`realization-${id}`}
          name="status"
          required
          defaultValue=""
          className="h-9 rounded-md border bg-background px-2 text-sm"
        >
          <option value="" disabled>
            Pilih
          </option>
          {Object.values(PengangkutanRealisasiStatus).map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value] ?? value}
            </option>
          ))}
        </select>
      </div>
      <Input
        name="alasanBatal"
        aria-label="Alasan batal (wajib bila batal)"
        maxLength={2000}
        placeholder="Alasan batal"
        className="max-w-56"
      />
      <Button type="submit" disabled={pending} variant="outline" size="sm">
        Simpan
      </Button>
      <Feedback state={state} />
    </form>
  );
}

export function FieldStaffRegionForm({
  id,
  wilayahId,
  wilayah,
}: {
  id: string;
  wilayahId: string | null;
  wilayah: Option[];
}) {
  const [state, action, pending] = useActionState(assignFieldStaffRegionAction, initialState);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <select
        name="wilayahId"
        required
        defaultValue={wilayahId ?? ''}
        aria-label="Wilayah petugas lapangan"
        className="h-9 rounded-md border bg-background px-2 text-xs"
      >
        <option value="" disabled>
          Pilih wilayah
        </option>
        {wilayah.map((row) => (
          <option key={row.id} value={row.id}>
            {row.nama}
          </option>
        ))}
      </select>
      <Button type="submit" disabled={pending} variant="outline" size="sm">
        Tetapkan wilayah
      </Button>
      <Feedback state={state} />
    </form>
  );
}

export function IssueForm({
  wilayah,
  schedules,
}: {
  wilayah: Option[];
  schedules: Array<{ id: string; nomorJadwal: string }>;
}) {
  const [state, action, pending] = useActionState(createIssueAction, initialState);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Catat kendala operasional</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-3">
          <Feedback state={state} />
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="issueWilayah">Wilayah</Label>
              <select
                id="issueWilayah"
                name="wilayahId"
                required
                defaultValue=""
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="" disabled>
                  Pilih wilayah
                </option>
                {wilayah.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.nama}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pengangkutanId">Jadwal terkait (opsional)</Label>
              <select
                id="pengangkutanId"
                name="pengangkutanId"
                defaultValue=""
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">Tidak terkait jadwal</option>
                {schedules.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.nomorJadwal}
                  </option>
                ))}
              </select>
            </div>
            <Input name="judul" placeholder="Judul kendala" maxLength={255} required />
            <textarea
              name="deskripsi"
              rows={3}
              maxLength={5000}
              required
              placeholder="Jelaskan kendala"
              className="rounded-md border bg-background px-3 py-2 text-sm"
            />
          </div>
          <Button type="submit" disabled={pending} className="btn btn-primary">
            Simpan kendala
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function IssueStatusForm({ id, status }: { id: string; status: string }) {
  const [state, action, pending] = useActionState(updateIssueAction, initialState);
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <select
        name="status"
        defaultValue={status}
        aria-label="Status kendala"
        className="h-9 rounded-md border bg-background px-2 text-sm"
      >
        {Object.values(KendalaOperasionalStatus).map((value) => (
          <option key={value} value={value}>
            {STATUS_LABELS[value] ?? value}
          </option>
        ))}
      </select>
      <Button type="submit" disabled={pending} variant="outline" size="sm">
        Perbarui
      </Button>
      <Feedback state={state} />
    </form>
  );
}
