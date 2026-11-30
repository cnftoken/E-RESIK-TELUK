import { eq } from 'drizzle-orm';
import { ArrowLeft, Printer, Download } from 'lucide-react';
import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { db } from '@/db';
import { pembayaran, pelanggan, tagihan, users, settings, pembayaranAlokasi, kreditLedger } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { decryptNIK } from '@/lib/crypto';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';

interface PembayaranKuitansiPageProps {
  params: Promise<{ id: string }>;
}

export default async function PembayaranKuitansiPage({ params }: PembayaranKuitansiPageProps) {
  const session = await getServerSession();
  if (!session?.user) {
    redirect('/login');
  }

  const { id } = await params;
  const pembayaranResult = await db
    .select({
      id: pembayaran.id,
      nomorPembayaran: pembayaran.nomorPembayaran,
      tagihanId: pembayaran.tagihanId,
      pelangganId: pembayaran.pelangganId,
      nominal: pembayaran.nominal,
      metode: pembayaran.metode,
      referensi: pembayaran.referensi,
      dicatatPada: pembayaran.dicatatPada,
      status: pembayaran.status,
      pelangganNama: pelanggan.nama,
      pelangganKode: pelanggan.nomorPelanggan,
      pelangganAlamat: pelanggan.alamat,
      pelangganRt: pelanggan.rt,
      pelangganRw: pelanggan.rw,
      pelangganNikEncrypted: pelanggan.nikEncrypted,
      pelangganNikIv: pelanggan.nikIv,
      pelangganNikAuthTag: pelanggan.nikAuthTag,
      pelangganNikKeyVersion: pelanggan.nikKeyVersion,
      tagihanNomor: tagihan.nomorTagihan,
      tagihanPeriode: tagihan.periode,
      dicatatOlehNama: users.name,
    })
    .from(pembayaran)
    .leftJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
    .leftJoin(tagihan, eq(pembayaran.tagihanId, tagihan.id))
    .leftJoin(users, eq(pembayaran.dicatatOleh, users.id))
    .where(eq(pembayaran.id, id))
    .limit(1);

  if (pembayaranResult.length === 0) {
    notFound();
  }

  const p = pembayaranResult[0];

  const allocations = await db.select({ nomorTagihan: tagihan.nomorTagihan, periode: tagihan.periode, nominal: pembayaranAlokasi.nominal }).from(pembayaranAlokasi).innerJoin(tagihan, eq(pembayaranAlokasi.tagihanId, tagihan.id)).where(eq(pembayaranAlokasi.pembayaranId, id));
  const creditEntries = await db.select({ mutasi: kreditLedger.mutasi }).from(kreditLedger).where(eq(kreditLedger.pembayaranId, id));
  const creditBalance = creditEntries.reduce((sum, entry) => sum + entry.mutasi, 0n);

  if (!['SUPER_ADMIN', 'ADMIN', 'PETUGAS'].includes(session.user.role)) {
    redirect('/dashboard');
  }

  const settingsResult = await db
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, 'kop_surat'))
    .limit(1);

  const kopSurat =
    settingsResult[0]?.value || 'PEMERINTAH KELURAHAN TELUK\nKECAMATAN TELUK\nKOTA BATAM';

  let nikLast4 = '-';
  if (
    p.pelangganNikEncrypted &&
    p.pelangganNikIv &&
    p.pelangganNikAuthTag &&
    p.pelangganNikKeyVersion
  ) {
    try {
      const decrypted = decryptNIK({
        ciphertext: p.pelangganNikEncrypted,
        iv: p.pelangganNikIv,
        authTag: p.pelangganNikAuthTag,
        keyVersion: p.pelangganNikKeyVersion,
      });
      nikLast4 = decrypted.slice(-4).padStart(16, '*');
    } catch {
      nikLast4 = '****';
    }
  }

  const metodeLabel =
    {
      tunai: 'Tunai',
      transfer: 'Transfer Bank',
      qris: 'QRIS',
      ewallet: 'E-wallet',
      lainnya: 'Lainnya',
    }[p.metode] || p.metode;

  const printStyles = `
    @media print {
      .no-print { display: none !important; }
      body { margin: 0; padding: 20px; font-family: Arial, sans-serif; }
    }
  `;

  return (
    <html lang="id">
      <head>
        <title>Kuitansi {p.nomorPembayaran}</title>
        <style>{printStyles}</style>
      </head>
      <body>
        <div className="mx-auto max-w-2xl space-y-6 p-6 md:p-8">
          <div className="no-print mb-6 flex items-center justify-between">
            <Link href={`/pembayaran/${p.id}`} className="btn btn-ghost">
              <ArrowLeft className="mr-1 size-4" />
              Kembali
            </Link>
            <div className="flex gap-2">
              <Button onClick={() => window.print()} variant="outline" className="no-print">
                <Printer className="mr-2 size-4" />
                Cetak
              </Button>
              <Link href={`/pembayaran/${p.id}/kuitansi/pdf`} className="btn btn-primary no-print">
                <Download className="mr-2 size-4" />
                PDF
              </Link>
            </div>
          </div>

          <div className="border-b-2 border-gray-800 pb-6 text-center">
            <pre className="whitespace-pre-wrap text-center font-mono text-sm leading-relaxed">
              {kopSurat}
            </pre>
            <h1 className="mb-1 mt-4 text-2xl font-bold">KUITANSI PEMBAYARAN</h1>
            <p className="text-lg font-medium">Retribusi Pengelolaan Sampah</p>
            <p className="mt-2 font-mono text-xl">{p.nomorPembayaran}</p>
            {p.status === 'dibatalkan' && <p className="mt-2 font-bold text-red-700">DIBATALKAN — BUKAN BUKTI PEMBAYARAN AKTIF</p>}
          </div>

          <div className="grid gap-4 text-sm md:grid-cols-2">
            <div>
              <p className="font-medium">Pelanggan</p>
              <p>{p.pelangganNama}</p>
              <p className="text-muted-foreground">{p.pelangganKode}</p>
            </div>
            <div>
              <p className="font-medium">NIK</p>
              <p>{nikLast4}</p>
            </div>
            <div>
              <p className="font-medium">Alamat</p>
              <p>
                {p.pelangganAlamat} RT {p.pelangganRt} RW {p.pelangganRw}
              </p>
            </div>
            <div>
              <p className="font-medium">Metode</p>
              <p>{metodeLabel}</p>
            </div>
            <div>
              <p className="font-medium">Referensi</p>
              <p>{p.referensi || '-'}</p>
            </div>
            <div>
              <p className="font-medium">Tanggal</p>
              <p>{formatWIB(new Date(p.dicatatPada), 'dd MMMM yyyy HH:mm')} WIB</p>
            </div>
          </div>

          <div className="border-y py-4">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="p-2 text-left font-medium">Uraian</th>
                  <th className="p-2 text-right font-medium">Nominal</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b">
                  <td className="p-2">Pembayaran diterima</td>
                  <td className="p-2 text-right font-mono">{formatRupiah(p.nominal)}</td>
                </tr>
                {allocations.map((allocation) => (
                  <tr key={`${allocation.nomorTagihan}-${allocation.periode}`} className="border-b">
                    <td className="p-2 text-sm text-muted-foreground">Alokasi: {allocation.nomorTagihan} ({allocation.periode})</td>
                    <td className="p-2 text-right font-mono">{formatRupiah(allocation.nominal)}</td>
                  </tr>
                ))}
                {allocations.length === 0 && p.tagihanNomor && (
                  <tr className="border-b"><td className="p-2 text-sm text-muted-foreground">Tagihan historis: {p.tagihanNomor} ({p.tagihanPeriode})</td><td className="p-2 text-right">—</td></tr>
                )}
                {creditBalance > 0n && (
                  <tr className="border-b"><td className="p-2">Kredit pelanggan</td><td className="p-2 text-right font-mono">{formatRupiah(creditBalance)}</td></tr>
                )}
                <tr>
                  <td className="p-2 font-medium">Total diterima</td>
                  <td className="p-2 text-right font-mono font-bold">{formatRupiah(p.nominal)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="space-y-4 border-t pt-6">
            <div className="flex justify-between">
              <div className="w-1/3 text-center">
                <p className="text-sm text-muted-foreground">Petugas Pencatat</p>
                <p className="mt-8 border-t pt-2 font-medium">
                  {p.dicatatOlehNama || session.user.name || session.user.email}
                </p>
              </div>
              <div className="w-1/3 text-center">
                <p className="text-sm text-muted-foreground">Tanggal</p>
                <p className="mt-8 border-t pt-2 font-medium">
                  {formatWIB(new Date(), 'dd MMMM yyyy')}
                </p>
              </div>
              <div className="w-1/3 text-center">
                <p className="text-sm text-muted-foreground">Pelanggan</p>
                <p className="mt-8 border-t pt-2 font-medium">{p.pelangganNama}</p>
              </div>
            </div>
          </div>

          <div className="no-print border-t pt-4 text-center text-sm text-muted-foreground">
            <p>Kuitansi ini sah tanpa tanda tangan basah (dicatat elektronik)</p>
            <p>Dicetak pada: {formatWIB(new Date(), 'dd MMMM yyyy HH:mm')} WIB</p>
          </div>
        </div>
      </body>
    </html>
  );
}
