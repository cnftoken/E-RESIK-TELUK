import { zipSync } from 'fflate';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import { formatRupiah } from '@/lib/rupiah';
import { getReports } from '@/server/services/laporan';

export type ExportSection = {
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
    .replace(/[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F]/g, '')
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

export function buildReportSections(
  reports: Awaited<ReturnType<typeof getReports>>
): ExportSection[] {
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
      headers: [
        'Wilayah',
        'Bulan (WIB)',
        'Jadwal',
        'Selesai',
        'Sebagian',
        'Batal',
        'Realisasi (%)',
        'Foto',
      ],
      rows: reports.operations.map((row) => [
        row.wilayah,
        row.bulan,
        row.jumlahJadwal,
        row.jumlahSelesai,
        row.jumlahSebagian,
        row.jumlahBatal,
        row.persentaseRealisasi,
        row.jumlahDokumentasi,
      ]),
    },
    {
      title: 'FR-LAP-06 Penyuluhan',
      headers: ['Bulan (WIB)', 'Status', 'Kegiatan', 'Selesai', 'Peserta tercatat', 'Foto'],
      rows: reports.education.map((row) => [
        row.bulan,
        row.status,
        row.jumlahKegiatan,
        row.jumlahSelesai,
        row.jumlahPeserta,
        row.jumlahDokumentasi,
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
  pdf.text('KPP MULIA SEJATI', 148, 14, { align: 'center' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7);
  pdf.text('by E-RESIK-TELUK', 148, 18, { align: 'center' });

  let startY = 25;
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

export type ReportExportFormat = 'csv' | 'pdf' | 'xlsx';

export interface GeneratedReportExport {
  bytes: Uint8Array;
  contentType: string;
  extension: ReportExportFormat;
}

export function generateReportExport(
  reports: Awaited<ReturnType<typeof getReports>>,
  format: ReportExportFormat
): GeneratedReportExport {
  const sections = buildReportSections(reports);
  if (format === 'csv') {
    return {
      bytes: new TextEncoder().encode(buildCsv(sections)),
      contentType: 'text/csv; charset=utf-8',
      extension: format,
    };
  }
  if (format === 'xlsx') {
    return {
      bytes: buildXlsx(sections),
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      extension: format,
    };
  }
  const pdf = buildPdf(sections);
  return {
    bytes: new Uint8Array(pdf),
    contentType: 'application/pdf',
    extension: format,
  };
}

export function countReportExportRows(reports: Awaited<ReturnType<typeof getReports>>): number {
  const sections = buildReportSections(reports);
  return sections.reduce((total, section) => total + section.rows.length, 0);
}
