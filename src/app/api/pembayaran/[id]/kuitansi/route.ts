import { and, eq } from 'drizzle-orm';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { pembayaran, pembayaranAlokasi, pelanggan, tagihan, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { Permission, UserRole, hasPermission } from '@/lib/domain';
import { getPelangganIdForUser } from '@/server/services/portal-warga';

export const runtime = 'nodejs';

const PEMBAYARAN_METODE_LABEL: Record<string, string> = {
  TUNAI: 'Tunai',
  TRANSFER: 'Transfer',
  QRIS: 'QRIS',
  EWALLET: 'E-wallet',
  LAINNYA: 'Lainnya',
};

function rupiah(value: bigint | null): string {
  if (value === null || value === undefined) return '-';
  const grouped = value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${grouped}`;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Belum masuk' }, { status: 401 });
  }

  const isWarga = session.user.role === UserRole.WARGA;
  if (!isWarga && !hasPermission(session.user.role as UserRole, Permission.PEMBAYARAN_BACA)) {
    return NextResponse.json({ error: 'Tidak berhak mengakses' }, { status: 403 });
  }

  const isSeksiIuran = session.user.role === UserRole.SEKSI_IURAN;
  const wilayahId = isSeksiIuran ? session.user.wilayahId : null;
  if (isSeksiIuran && !wilayahId) {
    return NextResponse.json({ error: 'Wilayah petugas belum ditetapkan' }, { status: 403 });
  }

  const { id } = await params;
  const pelangganId = isWarga ? await getPelangganIdForUser(session.user.id) : null;
  if (isWarga && !pelangganId) {
    return NextResponse.json({ error: 'Pembayaran tidak ditemukan' }, { status: 404 });
  }

  const [record] = await db
    .select({
      id: pembayaran.id,
      nomorPembayaran: pembayaran.nomorPembayaran,
      pelangganId: pembayaran.pelangganId,
      pelangganNama: pelanggan.nama,
      nominal: pembayaran.nominal,
      metode: pembayaran.metode,
      referensi: pembayaran.referensi,
      status: pembayaran.status,
      dicataturOleh: users.name,
      dicatatPada: pembayaran.dicatatPada,
      dibatalkanPada: pembayaran.dibatalkanPada,
    })
    .from(pembayaran)
    .leftJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
    .leftJoin(users, eq(pembayaran.dicatatOleh, users.id))
    .where(
      and(
        eq(pembayaran.id, id),
        pelangganId ? eq(pembayaran.pelangganId, pelangganId) : undefined,
        wilayahId ? eq(pelanggan.wilayahId, wilayahId) : undefined
      )
    )
    .limit(1);

  if (!record) {
    return NextResponse.json({ error: 'Pembayaran tidak ditemukan' }, { status: 404 });
  }
  const allocations = await db
    .select({
      nomorTagihan: tagihan.nomorTagihan,
      nominal: pembayaranAlokasi.nominal,
      periode: tagihan.periode,
    })
    .from(pembayaranAlokasi)
    .innerJoin(tagihan, eq(pembayaranAlokasi.tagihanId, tagihan.id))
    .where(eq(pembayaranAlokasi.pembayaranId, id))
    .orderBy(tagihan.periode);

  const methodLabel = PEMBAYARAN_METODE_LABEL[record.metode] ?? record.metode;

  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text('KUITANSI', 105, 20, { align: 'center' });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text('KPP MULIA SEJATI', 105, 27, { align: 'center' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6);
  pdf.text('by E-RESIK-TELUK', 105, 30, { align: 'center' });
  pdf.setFontSize(10);
  pdf.text('Pendapatan Asli Daerah - Kabupaten Teluk', 105, 35, { align: 'center' });

  autoTable(pdf, {
    startY: 43,
    theme: 'plain',
    body: [
      [
        'Nomor Kuitansi',
        record.nomorPembayaran,
        'Tanggal',
        record.dicatatPada.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }),
      ],
      ['Pelanggan', record.pelangganNama ?? '-', 'Metode', methodLabel],
      ['Nominal', rupiah(record.nominal), 'Status', record.status.toUpperCase()],
    ],
    styles: { fontSize: 9, cellPadding: 2.5 },
    columnStyles: { 0: { fontStyle: 'bold' }, 2: { fontStyle: 'bold' } },
  });

  const tableStart =
    (pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 75;

  if (allocations.length > 0) {
    pdf.setFont('helvetica', 'bold');
    pdf.text('Tagihan yang Dibayar', 14, tableStart + 10);
    autoTable(pdf, {
      startY: tableStart + 13,
      head: [['No.', 'Nomor Tagihan', 'Periode', 'Nominal']],
      body: allocations.map((item, index) => [
        String(index + 1),
        item.nomorTagihan,
        item.periode,
        rupiah(item.nominal),
      ]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [35, 55, 75] },
    });
  }

  const bytes = pdf.output('arraybuffer');
  return new NextResponse(bytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="kuitansi-${record.nomorPembayaran}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
