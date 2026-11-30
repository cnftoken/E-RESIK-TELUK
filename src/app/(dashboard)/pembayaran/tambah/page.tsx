import { format } from 'date-fns';
import { eq, and, or } from 'drizzle-orm';
import { ArrowLeft, RotateCcw, Calculator } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { db } from '@/db';
import { pelanggan, tagihan, nomorUrut } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { TagihanStatus, PelangganStatus } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';

export default async function PembayaranTambahPage(
  searchParams: Promise<{ tagihan?: string; pelanggan?: string }>
) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN', 'PETUGAS'].includes(session.user.role)) {
    redirect('/dashboard');
  }

  const { tagihan: tagihanIdParam, pelanggan: pelangganIdParam } = await searchParams;

  const allPelanggan = await db
    .select({
      id: pelanggan.id,
      nama: pelanggan.nama,
      nomorPelanggan: pelanggan.nomorPelanggan,
      wilayahId: pelanggan.wilayahId,
    })
    .from(pelanggan)
    .where(eq(pelanggan.status, PelangganStatus.AKTIF))
    .orderBy(pelanggan.nama);

  let selectedPelanggan = allPelanggan[0] || null;
  if (pelangganIdParam) {
    const found = allPelanggan.find((p) => p.id === pelangganIdParam);
    if (found) selectedPelanggan = found;
  }

  let openTagihan: (typeof tagihan.$inferSelect)[] = [];
  if (selectedPelanggan) {
    // Also include SEBAGIAN status
    const tagihanResult = await db
      .select()
      .from(tagihan)
      .where(
        and(
          eq(tagihan.pelangganId, selectedPelanggan.id),
          or(
            eq(tagihan.status, TagihanStatus.BELUM_BAYAR),
            eq(tagihan.status, TagihanStatus.SEBAGIAN)
          )
        )
      )
      .orderBy(tagihan.jatuhTempo);

    openTagihan = tagihanResult;
  }

  // If tagihanIdParam is provided, find that tagihan's pelanggan
  if (tagihanIdParam && !pelangganIdParam) {
    const t = await db
      .select({ pelangganId: tagihan.pelangganId })
      .from(tagihan)
      .where(eq(tagihan.id, tagihanIdParam))
      .limit(1);
    if (t.length > 0) {
      const found = allPelanggan.find((p) => p.id === t[0].pelangganId);
      if (found) selectedPelanggan = found;
    }
  }

  const nextNomorUrutResult = await db
    .select({ lastNumber: nomorUrut.lastNumber })
    .from(nomorUrut)
    .where(and(eq(nomorUrut.prefix, 'PMB'), eq(nomorUrut.periode, format(new Date(), 'yyyy-MM'))))
    .limit(1);

  const nextNomorUrut = nextNomorUrutResult[0]?.lastNumber ?? 0;
  const nextNomor = `PMB-${format(new Date(), 'yyyyMM')}-${String(nextNomorUrut + 1).padStart(6, '0')}`;

  const totalSisa = openTagihan.reduce((sum, t) => sum + (t.nominal - t.dibayar), 0n);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/pembayaran" className="btn btn-ghost">
          <ArrowLeft className="mr-1 size-4" />
          Kembali
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Catat Pembayaran Baru</h1>
          <p className="text-muted-foreground">
            Pilih pelanggan, masukkan nominal, sistem akan alokasikan ke tagihan tertua (FIFO)
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <RotateCcw className="size-5" />
              Parameter Pembayaran
            </CardTitle>
            <CardDescription>Isi form untuk mencatat pembayaran baru</CardDescription>
          </CardHeader>
          <CardContent>
            <form action="/api/pembayaran" method="POST" className="space-y-4" id="pembayaranForm">
              <input type="hidden" name="idempotencyKey" id="idempotencyKey" />

              <div>
                <Label htmlFor="pelangganId">Pelanggan *</Label>
                <Select
                  name="pelangganId"
                  required
                  defaultValue={selectedPelanggan?.id}
                  onValueChange={(value) => {
                    window.location.href = `/pembayaran/tambah?pelanggan=${value}`;
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih pelanggan" />
                  </SelectTrigger>
                  <SelectContent>
                    {allPelanggan.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.nama} ({p.nomorPelanggan})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="nomorPembayaran">Nomor Pembayaran</Label>
                <Input
                  id="nomorPembayaran"
                  name="nomorPembayaran"
                  value={nextNomor}
                  readOnly
                  className="bg-muted font-mono"
                />
              </div>

              <div>
                <Label htmlFor="nominal">Nominal Pembayaran (Rupiah) *</Label>
                <Input
                  id="nominal"
                  name="nominal"
                  type="number"
                  required
                  min="1"
                  step="1000"
                  placeholder="Contoh: 50000"
                  inputMode="numeric"
                  className="font-mono text-lg"
                />
              </div>

              <div>
                <Label htmlFor="metode">Metode *</Label>
                <Select name="metode" required defaultValue="TUNAI">
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih metode" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TUNAI">Tunai</SelectItem>
                    <SelectItem value="TRANSFER">Transfer</SelectItem>
                    <SelectItem value="QRIS">QRIS</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="referensi">Referensi</Label>
                <Input
                  id="referensi"
                  name="referensi"
                  placeholder="Nomor bukti transfer, QRIS ID, dll (opsional)"
                  maxLength={100}
                />
              </div>

              <div>
                <Label htmlFor="dicatatPada">Tanggal Pencatatan *</Label>
                <Input
                  id="dicatatPada"
                  name="dicatatPada"
                  type="datetime-local"
                  required
                  defaultValue={format(new Date(), "yyyy-MM-dd'T'HH:mm")}
                />
              </div>

              <div className="border-t pt-4">
                <Button
                  type="submit"
                  className="btn-primary w-full"
                  disabled={openTagihan.length === 0}
                >
                  <Calculator className="mr-2 size-4" />
                  Simpan & Alokasikan (FIFO)
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Calculator className="size-5" />
                Alokasi Otomatis (FIFO)
              </span>
              {selectedPelanggan && totalSisa > 0 && (
                <span className="font-mono text-lg font-bold text-green-600">
                  Total Sisa: {formatRupiah(totalSisa)}
                </span>
              )}
            </CardTitle>
            <CardDescription>
              Pembayaran dialokasikan ke tagihan tertua (berdasarkan jatuh tempo) yang belum lunas.
              Masukkan nominal di sebelah kiri untuk melihat pratinjau alokasi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {selectedPelanggan ? (
              <>
                <div className="mb-4 rounded-lg bg-blue-50 p-3 text-sm">
                  <p className="font-medium">
                    Pelanggan: {selectedPelanggan.nama} ({selectedPelanggan.nomorPelanggan})
                  </p>
                  <p className="text-muted-foreground">
                    Total tagihan terbuka: {openTagihan.length} · Total sisa:{' '}
                    {formatRupiah(totalSisa)}
                  </p>
                </div>
                {openTagihan.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground">
                    <p>Pelanggan ini tidak memiliki tagihan terbuka</p>
                  </div>
                ) : (
                  <div className="max-h-96 overflow-y-auto rounded-md border">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 bg-muted">
                        <tr>
                          <th className="p-3 text-left font-medium">No</th>
                          <th className="p-3 text-left font-medium">Nomor Tagihan</th>
                          <th className="p-3 text-left font-medium">Periode</th>
                          <th className="p-3 text-right font-medium">Nominal</th>
                          <th className="p-3 text-right font-medium">Dibayar</th>
                          <th className="p-3 text-right font-medium">Sisa</th>
                          <th className="p-3 text-right font-medium">Akan Dibayar</th>
                          <th className="p-3 text-left font-medium">Jatuh Tempo</th>
                        </tr>
                      </thead>
                      <tbody id="alokasiTable">
                        {openTagihan.map((t, index) => (
                          <tr key={t.id} className="border-t hover:bg-muted/50">
                            <td className="p-3">{index + 1}</td>
                            <td className="p-3 font-mono">{t.nomorTagihan}</td>
                            <td className="p-3">{t.periode}</td>
                            <td className="p-3 text-right font-mono">{formatRupiah(t.nominal)}</td>
                            <td className="p-3 text-right font-mono">{formatRupiah(t.dibayar)}</td>
                            <td
                              className="p-3 text-right font-mono font-medium text-red-600"
                              data-sisa={t.nominal - t.dibayar}
                            >
                              {formatRupiah(t.nominal - t.dibayar)}
                            </td>
                            <td
                              className="p-3 text-right font-mono font-medium text-green-600"
                              data-akan-dibayar="0"
                            >
                              Rp 0
                            </td>
                            <td className="p-3 text-xs text-muted-foreground">
                              {formatWIB(new Date(t.jatuhTempo), 'dd MMM yyyy')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : (
              <div className="py-8 text-center text-muted-foreground">
                <p>Pilih pelanggan di sebelah kiri untuk melihat tagihan terbuka</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function TambahPageClient() {
  if (typeof window !== 'undefined') {
    const nominalInput = document.getElementById('nominal') as HTMLInputElement;
    if (nominalInput) {
      nominalInput.addEventListener('input', () => {
        const nominal = BigInt(nominalInput.value || '0');
        const rows = document.querySelectorAll('#alokasiTable tr');
        let remaining = nominal;

        rows.forEach((row) => {
          const sisaCell = row.querySelector('[data-sisa]');
          const akanCell = row.querySelector('[data-akan-dibayar]');
          if (sisaCell && akanCell) {
            const sisa = BigInt(sisaCell.getAttribute('data-sisa') || '0');
            if (remaining <= 0n) {
              akanCell.textContent = 'Rp 0';
              akanCell.setAttribute('data-akan-dibayar', '0');
            } else {
              const payAmount = sisa < remaining ? sisa : remaining;
              akanCell.textContent = formatRupiahClient(payAmount);
              akanCell.setAttribute('data-akan-dibayar', payAmount.toString());
              remaining -= payAmount;
            }
          }
        });
      });
    }
  }
  return null;
}

function formatRupiahClient(amount: bigint): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(amount));
}
