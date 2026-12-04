'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createKeuanganExpenseAction } from '@/server/actions/keuangan';

interface CashBookOption {
  id: string;
  periode: string;
  status: string;
}

interface KeuanganExpenseFormProps {
  cashBooks: CashBookOption[];
  selectedPeriod: string;
  defaultDate: string;
}

export function KeuanganExpenseForm({
  cashBooks,
  selectedPeriod,
  defaultDate,
}: KeuanganExpenseFormProps) {
  const router = useRouter();
  const [jenis, setJenis] = useState('operasional');
  const [kategori, setKategori] = useState('BBM kendaraan');
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(createKeuanganExpenseAction, {});
  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
      setJenis('operasional');
      setKategori('BBM kendaraan');
      router.refresh();
    }
  }, [router, state.success]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Catat Pengeluaran</CardTitle>
        <CardDescription>
          Pengeluaran di bawah Rp100.000 langsung dicatat. Pengeluaran Rp100.000 atau lebih menunggu persetujuan Ketua sebelum masuk buku kas. Transaksi gaji dicatat per penerima dan hanya satu kali untuk setiap penerima dalam satu bulan.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {cashBooks.length === 0 ? (
          <div className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">
            Belum ada buku kas aktif untuk periode {selectedPeriod}. Buat buku kas melalui{' '}
            <Link href="/kas/tambah" className="font-medium text-primary underline">
              halaman Buku Kas
            </Link>{' '}
            terlebih dahulu.
          </div>
        ) : (
          <form ref={formRef} action={formAction} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="bukuKasId">Buku kas *</Label>
              <select
                id="bukuKasId"
                name="bukuKasId"
                required
                defaultValue={cashBooks[0]?.id}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {cashBooks.map((book) => (
                  <option key={book.id} value={book.id}>
                    {book.periode} · {book.status === 'dibuka_kembali' ? 'Dibuka kembali' : 'Draft'}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tanggal">Tanggal transaksi *</Label>
              <Input id="tanggal" name="tanggal" type="date" defaultValue={defaultDate} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="jenis">Jenis pengeluaran *</Label>
              <select
                id="jenis"
                name="jenis"
                value={jenis}
                onChange={(event) => {
                  const value = event.target.value;
                  setJenis(value);
                  setKategori(
                    value === 'gaji'
                      ? 'Gaji bulanan'
                      : value === 'lainnya'
                        ? 'Pengeluaran lainnya'
                        : 'BBM kendaraan'
                  );
                }}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="operasional">Operasional</option>
                <option value="gaji">Gaji dan honor</option>
                <option value="lainnya">Lainnya</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="kategori">Kategori / komponen *</Label>
              <Input
                id="kategori"
                name="kategori"
                list="kategori-keuangan"
                required
                maxLength={100}
                value={kategori}
                onChange={(event) => setKategori(event.target.value)}
                placeholder="Contoh: BBM, perawatan kendaraan, gaji petugas"
              />
              <datalist id="kategori-keuangan">
                <option value="BBM kendaraan" />
                <option value="Perawatan kendaraan" />
                <option value="Alat kebersihan" />
                <option value="Perlengkapan petugas" />
                <option value="Listrik dan komunikasi" />
                <option value="ATK dan administrasi" />
                <option value="Gaji bulanan" />
                <option value="Honor kegiatan" />
                <option value="Tunjangan" />
                <option value="Kegiatan sosial" />
                <option value="Biaya tak terduga" />
              </datalist>
            </div>
            {jenis === 'gaji' && (
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="penerima">Nama penerima gaji / honor *</Label>
                <Input id="penerima" name="penerima" required maxLength={255} />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="nominal">Nominal (Rp) *</Label>
              <Input
                id="nominal"
                name="nominal"
                type="number"
                min="1"
                max="999999999999999"
                step="1"
                inputMode="numeric"
                required
                placeholder="Contoh: 250000"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="nomorBukti">Nomor bukti (opsional)</Label>
              <Input
                id="nomorBukti"
                name="nomorBukti"
                maxLength={100}
                placeholder="Nomor kuitansi / referensi"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="keterangan">Keterangan *</Label>
              <textarea
                id="keterangan"
                name="keterangan"
                minLength={3}
                maxLength={500}
                rows={3}
                required
                placeholder="Rincian tujuan pengeluaran"
                className="flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            {state.error && (
              <p role="alert" className="text-sm text-destructive sm:col-span-2">
                {state.error}
              </p>
            )}
            {state.success && (
              <p role="status" className="text-sm text-green-700 sm:col-span-2">
                {state.pendingApproval ? 'Pengajuan pengeluaran dikirim ke Ketua untuk persetujuan.' : 'Pengeluaran berhasil dicatat ke buku kas.'}
              </p>
            )}
            <div className="flex justify-end sm:col-span-2">
              <Button type="submit" disabled={pending}>
                {pending ? 'Menyimpan...' : 'Simpan Pengeluaran'}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
