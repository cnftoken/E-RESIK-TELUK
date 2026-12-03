'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { updatePengaturanAction } from '@/server/actions/pengaturan';
import type { PengaturanUmum } from '@/server/services/pengaturan';

const initialState: { error?: string; success?: string } = {};

export function PengaturanForm({
  value,
  canEditAdministrative,
  canEditFinancial,
}: {
  value: PengaturanUmum;
  canEditAdministrative: boolean;
  canEditFinancial: boolean;
}) {
  const [state, action, pending] = useActionState(updatePengaturanAction, initialState);

  return (
    <form action={action} className="space-y-6">
      {canEditAdministrative ? (
        <Card>
          <CardHeader>
            <CardTitle>Identitas Kelurahan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="namaKelurahan">Nama kelurahan</Label>
              <Input
                id="namaKelurahan"
                name="namaKelurahan"
                required
                maxLength={150}
                defaultValue={value.namaKelurahan}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="kontak">Kontak</Label>
              <Input id="kontak" name="kontak" maxLength={100} defaultValue={value.kontak} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="alamat">Alamat</Label>
              <Input id="alamat" name="alamat" maxLength={500} defaultValue={value.alamat} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="kopSurat">Kop surat kuitansi dan laporan</Label>
              <textarea
                id="kopSurat"
                name="kopSurat"
                required
                maxLength={1000}
                rows={3}
                defaultValue={value.kopSurat}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              />
            </div>
          </CardContent>
        </Card>
      ) : null}

      {canEditFinancial ? (
        <Card>
          <CardHeader>
            <CardTitle>Ketentuan Tagihan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="tanggalJatuhTempo">Tanggal jatuh tempo setiap bulan (1–31)</Label>
              <Input
                id="tanggalJatuhTempo"
                name="tanggalJatuhTempo"
                type="number"
                min={1}
                max={31}
                required
                defaultValue={value.tanggalJatuhTempo}
              />
            </div>
            <div className="flex items-center gap-3 pt-6">
              <input
                id="dendaAktif"
                name="dendaAktif"
                type="checkbox"
                defaultChecked={value.dendaAktif}
                className="size-4"
              />
              <Label htmlFor="dendaAktif">Aktifkan denda keterlambatan</Label>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dendaPerPeriode">Denda per periode keterlambatan (Rupiah)</Label>
              <Input
                id="dendaPerPeriode"
                name="dendaPerPeriode"
                inputMode="numeric"
                pattern="[0-9]+"
                required
                defaultValue={value.dendaPerPeriode}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dendaMaksimum">Batas maksimum total denda (Rupiah)</Label>
              <Input
                id="dendaMaksimum"
                name="dendaMaksimum"
                inputMode="numeric"
                pattern="[0-9]+"
                required
                defaultValue={value.dendaMaksimum}
              />
            </div>
            <p className="text-sm text-muted-foreground md:col-span-2">
              Sesuai BR-06, denda awalnya nonaktif. Pengaturan denda tersimpan sebagai kebijakan;
              perhitungan denda otomatis merupakan kebutuhan FR-TGH-03 berprioritas S.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {canEditFinancial ? (
        <Card>
          <CardHeader>
            <CardTitle>Rekening dan Persetujuan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="namaBank">Nama bank</Label>
              <Input id="namaBank" name="namaBank" maxLength={100} defaultValue={value.namaBank} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="nomorRekening">Nomor rekening</Label>
              <Input
                id="nomorRekening"
                name="nomorRekening"
                maxLength={50}
                defaultValue={value.nomorRekening}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="namaPemilikRekening">Nama pemilik rekening</Label>
              <Input
                id="namaPemilikRekening"
                name="namaPemilikRekening"
                maxLength={150}
                defaultValue={value.namaPemilikRekening}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ambangPersetujuanPembatalan">Ambang persetujuan Ketua (Rupiah)</Label>
              <Input
                id="ambangPersetujuanPembatalan"
                name="ambangPersetujuanPembatalan"
                inputMode="numeric"
                pattern="[0-9]+"
                required
                defaultValue={value.ambangPersetujuanPembatalan}
              />
            </div>
          </CardContent>
        </Card>
      ) : null}

      {canEditAdministrative ? (
        <Card>
          <CardHeader>
            <CardTitle>Penanda Tangan Kuitansi</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="penandaTanganNama">Nama penanda tangan</Label>
              <Input
                id="penandaTanganNama"
                name="penandaTanganNama"
                maxLength={150}
                defaultValue={value.penandaTanganNama}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="penandaTanganJabatan">Jabatan penanda tangan</Label>
              <Input
                id="penandaTanganJabatan"
                name="penandaTanganJabatan"
                maxLength={100}
                defaultValue={value.penandaTanganJabatan}
              />
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Alasan Perubahan</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label htmlFor="alasanPerubahan">Jelaskan alasan perubahan pengaturan</Label>
          <textarea
            id="alasanPerubahan"
            name="alasanPerubahan"
            required
            minLength={5}
            maxLength={500}
            rows={3}
            placeholder="Contoh: Penyesuaian ketentuan berdasarkan keputusan rapat pengurus."
            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          />
          <p className="text-xs text-muted-foreground">
            Alasan disimpan dalam audit aktivitas. Nomor rekening disamarkan pada catatan audit.
          </p>
        </CardContent>
      </Card>
      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p role="status" className="text-sm text-green-700">
          {state.success}
        </p>
      ) : null}
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? 'Menyimpan…' : 'Simpan Pengaturan'}
        </Button>
      </div>
    </form>
  );
}
