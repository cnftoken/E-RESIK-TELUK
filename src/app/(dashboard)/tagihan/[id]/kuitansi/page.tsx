import { eq, and, desc, isNull, or, sql } from 'drizzle-orm';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';

import { PrintButton } from '@/components/print/print-button';
import { db } from '@/db';
import {
  tagihan,
  pelanggan,
  tarif,
  wilayah,
  users,
  pembayaran,
  pembayaranAlokasi,
} from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { decryptNIK } from '@/lib/crypto';
import { UserRole } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';
import { canViewTagihan } from '@/server/auth/page-access';
import { getPelangganIdForUser } from '@/server/services/portal-warga';

interface TagihanKuitansiPageProps {
  params: Promise<{ id: string }>;
}

export default async function TagihanKuitansiPage({ params }: TagihanKuitansiPageProps) {
  const session = await getServerSession();
  if (!session?.user) {
    redirect('/login');
  }
  const isResident = session.user.role === UserRole.WARGA;
  const residentPelangganId = isResident ? await getPelangganIdForUser(session.user.id) : null;
  const wilayahId =
    session.user.role === UserRole.SEKSI_IURAN ? (session.user.wilayahId ?? undefined) : undefined;
  if (isResident) {
    if (!residentPelangganId) notFound();
  } else if (
    !canViewTagihan(session.user) ||
    (session.user.role === UserRole.SEKSI_IURAN && !wilayahId)
  ) {
    redirect('/dashboard');
  }

  const { id } = await params;
  const conditions = [eq(tagihan.id, id)];
  if (residentPelangganId) {
    conditions.push(eq(tagihan.pelangganId, residentPelangganId));
  }
  if (wilayahId) {
    conditions.push(eq(pelanggan.wilayahId, wilayahId));
  }

  const tagihanResult = await db
    .select({
      id: tagihan.id,
      nomorTagihan: tagihan.nomorTagihan,
      pelangganId: tagihan.pelangganId,
      tarifId: tagihan.tarifId,
      periode: tagihan.periode,
      nominal: tagihan.nominal,
      dibayar: tagihan.dibayar,
      status: tagihan.status,
      jatuhTempo: tagihan.jatuhTempo,
      pengaturanSnapshot: tagihan.pengaturanSnapshot,
      diterbitkanPada: tagihan.diterbitkanPada,
      pelangganNama: pelanggan.nama,
      pelangganKode: pelanggan.nomorPelanggan,
      pelangganAlamat: pelanggan.alamat,
      pelangganRt: pelanggan.rt,
      pelangganRw: pelanggan.rw,
      pelangganNikEncrypted: pelanggan.nikEncrypted,
      pelangganNikIv: pelanggan.nikIv,
      pelangganNikAuthTag: pelanggan.nikAuthTag,
      pelangganNikKeyVersion: pelanggan.nikKeyVersion,
      tarifNama: tarif.nama,
      tarifKode: tarif.kode,
      wilayahNama: wilayah.nama,
      wilayahKode: wilayah.kode,
    })
    .from(tagihan)
    .leftJoin(pelanggan, eq(tagihan.pelangganId, pelanggan.id))
    .leftJoin(tarif, eq(tagihan.tarifId, tarif.id))
    .leftJoin(wilayah, eq(pelanggan.wilayahId, wilayah.id))
    .where(and(...conditions))
    .limit(1);

  if (tagihanResult.length === 0) {
    notFound();
  }

  const t = tagihanResult[0];

  const snapshot = t.pengaturanSnapshot as {
    kopSurat?: string;
    namaKelurahan?: string;
    alamat?: string;
    kontak?: string;
    namaBank?: string;
    nomorRekening?: string;
    namaPemilikRekening?: string;
    penandaTanganNama?: string;
    penandaTanganJabatan?: string;
  };
  const kopSurat = snapshot.kopSurat || 'PEMERINTAH KELURAHAN TELUK';

  const pembayaranResult = await db
    .select({
      id: pembayaran.id,
      nomorPembayaran: pembayaran.nomorPembayaran,
      nominal: sql<bigint>`COALESCE(${pembayaranAlokasi.nominal}, ${pembayaran.nominal})`,
      metode: pembayaran.metode,
      referensi: pembayaran.referensi,
      dicatatPada: pembayaran.dicatatPada,
      dicatatOlehNama: users.name,
    })
    .from(pembayaran)
    .leftJoin(pembayaranAlokasi, eq(pembayaranAlokasi.pembayaranId, pembayaran.id))
    .leftJoin(users, eq(pembayaran.dicatatOleh, users.id))
    .where(
      and(
        or(eq(pembayaranAlokasi.tagihanId, id), eq(pembayaran.tagihanId, id)),
        isNull(pembayaran.dibatalkanPada)
      )
    )
    .orderBy(desc(pembayaran.dicatatPada));

  let nikLast4 = '-';
  if (
    t.pelangganNikEncrypted &&
    t.pelangganNikIv &&
    t.pelangganNikAuthTag &&
    t.pelangganNikKeyVersion
  ) {
    try {
      const decrypted = decryptNIK({
        ciphertext: t.pelangganNikEncrypted,
        iv: t.pelangganNikIv,
        authTag: t.pelangganNikAuthTag,
        keyVersion: t.pelangganNikKeyVersion,
      });
      nikLast4 = decrypted.slice(-4).padStart(16, '*');
    } catch {
      nikLast4 = '****';
    }
  }

  const sisaTagihan = t.nominal - t.dibayar;
  const totalBayar = pembayaranResult.reduce((sum, p) => sum + p.nominal, 0n);

  const printStyles = `
    @media print {
      .no-print { display: none !important; }
      body { margin: 0; padding: 20px; font-family: Arial, sans-serif; }
      .kuitansi-container { max-width: 210mm; margin: 0 auto; }
    }
  `;

  return (
    <div lang="id">
      <style>{printStyles}</style>
      <div className="mx-auto max-w-2xl space-y-6 p-6 md:p-8">
        <div className="no-print mb-6 flex items-center justify-between">
          <Link href={`/tagihan/${t.id}`} className="btn btn-ghost">
            <ArrowLeft className="mr-1 size-4" />
            Kembali
          </Link>
          <PrintButton />
        </div>

        <div className="border-b-2 border-gray-800 pb-6 text-center">
          <pre className="text-center font-mono text-sm leading-relaxed whitespace-pre-wrap">
            {kopSurat}
          </pre>
          {snapshot.namaKelurahan ? (
            <p className="mt-1 font-medium">{snapshot.namaKelurahan}</p>
          ) : null}
          {snapshot.alamat ? <p className="text-sm">{snapshot.alamat}</p> : null}
          {snapshot.kontak ? <p className="text-sm">Kontak: {snapshot.kontak}</p> : null}
          <h1 className="mt-4 mb-1 text-2xl font-bold">KUITANSI PEMBAYARAN</h1>
          <p className="text-lg font-medium">Retribusi Pengelolaan Sampah</p>
          <p className="mt-2 font-mono text-xl">{t.nomorTagihan}</p>
        </div>

        <div className="grid gap-4 text-sm md:grid-cols-2">
          <div>
            <p className="font-medium">Pelanggan</p>
            <p>{t.pelangganNama}</p>
            <p className="text-muted-foreground">{t.pelangganKode}</p>
          </div>
          <div>
            <p className="font-medium">NIK</p>
            <p>{nikLast4}</p>
          </div>
          <div>
            <p className="font-medium">Alamat</p>
            <p>
              {t.pelangganAlamat} RT {t.pelangganRt} RW {t.pelangganRw}
            </p>
          </div>
          <div>
            <p className="font-medium">Wilayah</p>
            <p>
              {t.wilayahNama} ({t.wilayahKode})
            </p>
          </div>
          <div>
            <p className="font-medium">Periode</p>
            <p>{t.periode}</p>
          </div>
          <div>
            <p className="font-medium">Tarif</p>
            <p>
              {t.tarifNama} ({t.tarifKode})
            </p>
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
                <td className="p-2">
                  Tagihan {t.tarifNama} Periode {t.periode}
                </td>
                <td className="p-2 text-right font-mono">{formatRupiah(t.nominal)}</td>
              </tr>
              {pembayaranResult.length > 0 && (
                <>
                  <tr className="bg-green-50">
                    <td className="p-2 font-medium">
                      Total Pembayaran ({pembayaranResult.length} transaksi)
                    </td>
                    <td className="p-2 text-right font-mono font-medium text-green-700">
                      {formatRupiah(totalBayar)}
                    </td>
                  </tr>
                  <tr>
                    <td className="p-2">Sisa Tagihan</td>
                    <td className="p-2 text-right font-mono font-bold text-red-700">
                      {formatRupiah(sisaTagihan)}
                    </td>
                  </tr>
                </>
              )}
              {pembayaranResult.length === 0 && (
                <tr>
                  <td className="p-2">Belum ada pembayaran</td>
                  <td className="p-2 text-right font-mono font-bold text-red-700">
                    {formatRupiah(t.nominal)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {pembayaranResult.length > 0 && (
          <div>
            <h3 className="mb-2 font-medium">Detail Pembayaran</h3>
            <table className="w-full border-t text-sm">
              <thead>
                <tr className="border-b bg-gray-50">
                  <th className="p-2 text-left font-medium">No. Pembayaran</th>
                  <th className="p-2 text-left font-medium">Tanggal</th>
                  <th className="p-2 text-right font-medium">Nominal</th>
                  <th className="p-2 text-left font-medium">Metode</th>
                  <th className="p-2 text-left font-medium">Referensi</th>
                  <th className="p-2 text-left font-medium">Petugas</th>
                </tr>
              </thead>
              <tbody>
                {pembayaranResult.map((p) => (
                  <tr key={p.id} className="border-b">
                    <td className="p-2 font-mono">{p.nomorPembayaran}</td>
                    <td className="p-2">
                      {formatWIB(new Date(p.dicatatPada), 'dd MMM yyyy HH:mm')}
                    </td>
                    <td className="p-2 text-right font-mono">{formatRupiah(p.nominal)}</td>
                    <td className="p-2 capitalize">{p.metode.toLowerCase()}</td>
                    <td className="p-2">{p.referensi || '-'}</td>
                    <td className="p-2">{p.dicatatOlehNama || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {snapshot.namaBank && snapshot.nomorRekening ? (
          <div className="rounded-md border p-3 text-sm">
            <p className="font-medium">Informasi Rekening</p>
            <p>
              {snapshot.namaBank} · {snapshot.nomorRekening}
            </p>
            {snapshot.namaPemilikRekening ? <p>Atas nama {snapshot.namaPemilikRekening}</p> : null}
          </div>
        ) : null}

        <div className="space-y-4 border-t pt-6">
          {snapshot.penandaTanganNama && snapshot.penandaTanganJabatan ? (
            <div className="mb-6 ml-auto w-1/2 text-center text-sm">
              <p>{snapshot.penandaTanganJabatan}</p>
              <p className="mt-16 border-t pt-2 font-medium">{snapshot.penandaTanganNama}</p>
            </div>
          ) : null}
          <div className="flex justify-between">
            <div className="w-1/3 text-center">
              <p className="text-sm text-muted-foreground">Petugas Pencatat</p>
              <p className="mt-8 border-t pt-2 font-medium">
                {session.user.name || session.user.email}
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
              <p className="mt-8 border-t pt-2 font-medium">{t.pelangganNama}</p>
            </div>
          </div>
        </div>

        <div className="no-print border-t pt-4 text-center text-sm text-muted-foreground">
          <p>Kuitansi ini sah tanpa tanda tangan basah (dicatat elektronik)</p>
          <p>Dicetak pada: {formatWIB(new Date(), 'dd MMMM yyyy HH:mm')} WIB</p>
        </div>
      </div>
    </div>
  );
}
