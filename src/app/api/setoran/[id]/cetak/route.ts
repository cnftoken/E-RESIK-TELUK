import { eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { NextResponse } from 'next/server';

import { db } from '@/db';
import { setoran, setoranPembayaran, pembayaran, pelanggan, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { Permission, UserRole, hasPermission } from '@/lib/domain';

export const runtime = 'nodejs';

function rupiah(value: bigint | null): string {
  if (value === null) return 'Belum dicatat';
  const grouped = value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${grouped}`;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession();
  if (
    !session?.user ||
    !(
      hasPermission(session.user.role as UserRole, Permission.SETORAN_BACA) ||
      hasPermission(session.user.role as UserRole, Permission.SETORAN_AJUHKAN) ||
      hasPermission(session.user.role as UserRole, Permission.SETORAN_VERIFIKASI)
    )
  ) {
    return NextResponse.json({ error: 'Tidak berhak mengakses' }, { status: 403 });
  }

  const { id } = await params;
  const petugas = alias(users, 'receipt_petugas');
  const bendahara = alias(users, 'receipt_bendahara');

  const [record] = await db
    .select({
      id: setoran.id,
      nomorSetoran: setoran.nomorSetoran,
      periode: setoran.periode,
      petugasId: setoran.petugasId,
      petugasNama: petugas.name,
      bendaharaNama: bendahara.name,
      totalNominal: setoran.totalNominal,
      totalDisetor: setoran.totalDisetor,
      alasanSelisih: setoran.alasanSelisih,
      status: setoran.status,
      disetorPada: setoran.disetorPada,
      diverifikasiPada: setoran.diverifikasiPada,
      catatan: setoran.catatan,
    })
    .from(setoran)
    .leftJoin(petugas, eq(setoran.petugasId, petugas.id))
    .leftJoin(bendahara, eq(setoran.diverifikasiOleh, bendahara.id))
    .where(eq(setoran.id, id))
    .limit(1);

  if (!record) {
    return NextResponse.json({ error: 'Setoran tidak ditemukan' }, { status: 404 });
  }
  if (session.user.role === UserRole.SEKSI_IURAN && record.petugasId !== session.user.id) {
    return NextResponse.json({ error: 'Tidak berhak mengakses setoran ini' }, { status: 403 });
  }

  const details = await db
    .select({
      nomorPembayaran: pembayaran.nomorPembayaran,
      pelanggan: pelanggan.nama,
      nominal: setoranPembayaran.nominal,
      tanggal: pembayaran.dicatatPada,
    })
    .from(setoranPembayaran)
    .innerJoin(pembayaran, eq(setoranPembayaran.pembayaranId, pembayaran.id))
    .innerJoin(pelanggan, eq(pembayaran.pelangganId, pelanggan.id))
    .where(eq(setoranPembayaran.setoranId, id))
    .orderBy(pembayaran.dicatatPada);

  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text('TANDA TERIMA SETORAN', 105, 20, { align: 'center' });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text('KPP MULIA SEJATI', 105, 27, { align: 'center' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6);
  pdf.text('by E-RESIK-TELUK', 105, 30, { align: 'center' });

  autoTable(pdf, {
    startY: 39,
    theme: 'plain',
    body: [
      ['Nomor Setoran', record.nomorSetoran, 'Periode', record.periode],
      ['Nama Petugas', record.petugasNama ?? '-', 'Status', record.status.toUpperCase()],
      [
        'Tanggal Setor',
        record.disetorPada.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }),
        'Bendahara',
        record.bendaharaNama ?? 'Belum diverifikasi',
      ],
      ['Total Tercatat', rupiah(record.totalNominal), 'Total Disetor', rupiah(record.totalDisetor)],
      [
        'Selisih',
        record.totalDisetor === null ? '-' : rupiah(record.totalDisetor - record.totalNominal),
        'Tanggal Verifikasi',
        record.diverifikasiPada?.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) ?? '-',
      ],
    ],
    styles: { fontSize: 9, cellPadding: 2.5 },
    columnStyles: { 0: { fontStyle: 'bold' }, 2: { fontStyle: 'bold' } },
  });

  const tableStart =
    (pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 75;
  pdf.setFont('helvetica', 'bold');
  pdf.text('RINCIAN PEMBAYARAN TUNAI', 14, tableStart + 10);
  autoTable(pdf, {
    startY: tableStart + 13,
    head: [['No.', 'Nomor Pembayaran', 'Pelanggan', 'Tanggal', 'Nominal']],
    body: details.map((item, index) => [
      String(index + 1),
      item.nomorPembayaran,
      item.pelanggan,
      item.tanggal.toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' }),
      rupiah(item.nominal),
    ]),
    foot: [['', '', '', 'TOTAL TERCATAT', rupiah(record.totalNominal)]],
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [35, 55, 75] },
    footStyles: { fontStyle: 'bold' },
  });

  let finalY =
    (pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
    tableStart + 25;
  if (record.alasanSelisih) {
    finalY += 9;
    pdf.setFont('helvetica', 'bold');
    pdf.text('Alasan Selisih:', 14, finalY);
    pdf.setFont('helvetica', 'normal');
    const lines = pdf.splitTextToSize(record.alasanSelisih, 180);
    pdf.text(lines, 14, finalY + 6);
    finalY += lines.length * 5 + 8;
  }
  if (record.catatan) {
    pdf.setFont('helvetica', 'bold');
    pdf.text('Catatan:', 14, finalY + 4);
    pdf.setFont('helvetica', 'normal');
    pdf.text(pdf.splitTextToSize(record.catatan, 180), 14, finalY + 10);
  }

  const bytes = pdf.output('arraybuffer');
  return new NextResponse(bytes, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="bukti-${record.nomorSetoran}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
