import { zipSync } from 'fflate';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { NextResponse } from 'next/server';

import { getServerSession } from '@/lib/auth-server';
import { Permission, UserRole, hasPermission } from '@/lib/domain';
import { formatRupiah } from '@/lib/rupiah';
import { getCurrentPeriod } from '@/lib/wib';
import { getReports } from '@/server/services/laporan';

export const runtime = 'nodejs';
export const maxDuration = 60;

type ExportSection = {
  title: string;
  headers: string[];
  rows: Array<Array<string | number>>;
};

function csvCell(value: string | number): string {
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function columnName(index: number): string {
  let value = index + 1;
  let result = '';
  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

function buildSections(reports: Awaited<ReturnType<typeof getReports>>): ExportSection[] {
  return [
    {
      title: 'FR-LAP-01 Pendapatan',
      headers: [
        'Periode',
        'Wilayah',
        'Kategori',
        'Tagihan terbit',
        'Realisasi alokasi',
        'Realisasi (%)',
      ],
      rows: reports.revenue.map((row) => [
        row.periode,
        row.wilayah,
        row.kategori,
        formatRupiah(BigInt(row.totalTagihan)),
        formatRupiah(BigInt(row.realisasi)),
        `${row.persentase.toFixed(2)}%`,
      ]),
    },
    {
      title: 'FR-LAP-02 Tunggakan',
      headers: ['Wilayah', 'Umur tunggakan (hari)', 'Jumlah tagihan', 'Sisa tunggakan'],
      rows: reports.arrears.map((row) => [
        row.wilayah,
        row.bucket,
        row.jumlah,
        formatRupiah(BigInt(row.sisa)),
      ]),
    },
    {
      title: 'FR-LAP-03 Pembayaran harian',
      headers: ['Tanggal (WIB)', 'Metode', 'Transaksi', 'Pendapatan kas'],
      rows: reports.payments.map((row) => [
        row.tanggal,
        row.metode,
        row.jumlah,
        formatRupiah(BigInt(row.total)),
      ]),
    },
    {
      title: 'FR-LAP-03 Pembayaran bulanan',
      headers: ['Bulan (WIB)', 'Metode', 'Transaksi', 'Pendapatan kas'],
      rows: reports.monthlyPayments.map((row) => [
        row.bulan,
        row.metode,
        row.jumlah,
        formatRupiah(BigInt(row.total)),
      ]),
    },
    {
      title: 'FR-LAP-04 Pelanggan',
      headers: ['Wilayah', 'Kategori', 'Status', 'Jumlah pelanggan'],
      rows: reports.customers.map((row) => [row.wilayah, row.kategori, row.status, row.jumlah]),
    },
    {
      title: 'FR-LAP-05 Setoran',
      headers: ['Petugas', 'Periode', 'Jumlah setoran', 'Nominal tercatat', 'Nominal disetor'],
      rows: reports.deposits.map((row) => [
        row.petugas ?? 'Tidak diketahui',
        row.periode,
        row.jumlahSetoran,
        formatRupiah(BigInt(row.nominalSetoran)),
        formatRupiah(BigInt(row.nominalDisetor)),
      ]),
    },
    {
      title: 'FR-LAP-05 Penagihan',
      headers: ['Petugas', 'Kasus aktif', 'Total nominal tunggakan'],
      rows: reports.collections.map((row) => [
        row.petugas ?? 'Belum ditugaskan',
        row.jumlahKasus,
        formatRupiah(BigInt(row.totalTertagih)),
      ]),
    },
    {
      title: 'FR-LAP-06 Pengangkutan',
      headers: ['Tanggal (WIB)', 'Status', 'Jadwal', 'Selesai'],
      rows: reports.operations.map((row) => [
        row.tanggal,
        row.status,
        row.jumlahJadwal,
        row.jumlahSelesai,
      ]),
    },
    {
      title: 'FR-LAP-06 Penyuluhan',
      headers: ['Bulan (WIB)', 'Status', 'Kegiatan', 'Selesai', 'Peserta tercatat'],
      rows: reports.education.map((row) => [
        row.bulan,
        row.status,
        row.jumlahKegiatan,
        row.jumlahSelesai,
        row.jumlahPeserta,
      ]),
    },
  ];
}

function buildCsv(sections: ExportSection[]): string {
  const rows: string[] = [];
  for (const section of sections) {
    rows.push(csvCell(section.title));
    rows.push(section.headers.map(csvCell).join(','));
    for (const row of section.rows) rows.push(row.map(csvCell).join(','));
    rows.push('');
  }
  return '\uFEFF' + rows.join('\r\n');
}

function buildXlsx(sections: ExportSection[]): Uint8Array {
  const rows: Array<Array<string | number>> = [];
  for (const section of sections) {
    rows.push([section.title]);
    rows.push(section.headers);
    rows.push(...section.rows);
    rows.push([]);
  }

  const sheetRows = rows
    .map((row, rowIndex) => {
      const cells = row
        .map((value, columnIndex) => {
          const reference = `${columnName(columnIndex)}${rowIndex + 1}`;
          if (typeof value === 'number' && Number.isFinite(value)) {
            return `<c r="${reference}"><v>${value}</v></c>`;
          }
          return `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(String(value))}</t></is></c>`;
        })
        .join('');
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join('');

  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': new TextEncoder().encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '</Types>'
    ),
    '_rels/.rels': new TextEncoder().encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>'
    ),
    'xl/workbook.xml': new TextEncoder().encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        '<sheets><sheet name="Laporan" sheetId="1" r:id="rId1"/></sheets></workbook>'
    ),
    'xl/_rels/workbook.xml.rels': new TextEncoder().encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '</Relationships>'
    ),
    'xl/worksheets/sheet1.xml': new TextEncoder().encode(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
        sheetRows +
        '</sheetData></worksheet>'
    ),
  };

  return zipSync(files, { level: 6 });
}

function buildPdf(sections: ExportSection[]): ArrayBuffer {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.text('LAPORAN E-RESIK-TELUK', 148, 14, { align: 'center' });

  let startY = 22;
  for (const section of sections) {
    if (startY > 175) {
      pdf.addPage();
      startY = 15;
    }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text(section.title, 14, startY);
    autoTable(pdf, {
      startY: startY + 3,
      head: [section.headers],
      body: section.rows.map((row) => row.map(String)),
      styles: { fontSize: 7, cellPadding: 1.8 },
      headStyles: { fillColor: [35, 55, 75] },
      margin: { left: 14, right: 14 },
    });
    startY =
      ((pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? startY) +
      10;
  }

  return pdf.output('arraybuffer');
}

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session?.user || !hasPermission(session.user.role as UserRole, Permission.LAPORAN_BACA)) {
    return NextResponse.json({ error: 'Tidak berhak mengakses laporan' }, { status: 403 });
  }

  const params = new URL(request.url).searchParams;
  const format = params.get('format') ?? 'csv';
  if (!['csv', 'pdf', 'xlsx'].includes(format)) {
    return NextResponse.json({ error: 'Format ekspor tidak valid' }, { status: 400 });
  }

  const periode = params.get('periode') ?? getCurrentPeriod();
  const tanggalMulai = params.get('tanggalMulai') ?? `${periode}-01`;
  const defaultLastDay = new Date(
    Number(periode.slice(0, 4)),
    Number(periode.slice(5, 7)),
    0
  ).getDate();
  const tanggalSelesai =
    params.get('tanggalSelesai') ?? `${periode}-${String(defaultLastDay).padStart(2, '0')}`;
  if (
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(periode) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(tanggalMulai) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(tanggalSelesai) ||
    tanggalSelesai < tanggalMulai
  ) {
    return NextResponse.json({ error: 'Rentang tanggal tidak valid' }, { status: 400 });
  }

  const reports = await getReports({ periode, tanggalMulai, tanggalSelesai });
  const sections = buildSections(reports);
  const baseName = `laporan-${periode}`;

  if (format === 'pdf') {
    return new NextResponse(buildPdf(sections), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${baseName}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    });
  }

  if (format === 'xlsx') {
    const bytes = buildXlsx(sections);
    const body = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(body).set(bytes);
    return new NextResponse(body, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${baseName}.xlsx"`,
        'Cache-Control': 'private, no-store',
      },
    });
  }

  return new NextResponse(buildCsv(sections), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${baseName}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
