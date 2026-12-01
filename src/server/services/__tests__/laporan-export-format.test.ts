import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { getReports } from '@/server/services/laporan';
import {
  countReportExportRows,
  generateReportExport,
} from '@/server/services/laporan-export-format';

const reports = {
  revenue: [],
  arrears: [],
  payments: [],
  monthlyPayments: [],
  customers: [
    {
      wilayah: '=HYPERLINK("https://attacker.test")',
      kategori: 'Rumah Tangga',
      status: 'aktif',
      jumlah: 1,
    },
  ],
  deposits: [],
  collections: [],
  operations: [],
  education: [],
} as unknown as Awaited<ReturnType<typeof getReports>>;

describe('report export formats (FR-LAP-07)', () => {
  it('counts exported data rows across all report sections', () => {
    expect(countReportExportRows(reports)).toBe(1);
  });

  it('neutralizes CSV formula injection in database text values', () => {
    const generated = generateReportExport(reports, 'csv');
    const csv = new TextDecoder().decode(generated.bytes);

    expect(csv).toContain('"\'=HYPERLINK(""https://attacker.test"")"');
    expect(generated.contentType).toContain('text/csv');
  });

  it('creates an XLSX workbook with inline text cells and no formulas', () => {
    const generated = generateReportExport(reports, 'xlsx');
    const archive = unzipSync(generated.bytes);
    const sheet = new TextDecoder().decode(archive['xl/worksheets/sheet1.xml']);

    expect(archive['xl/workbook.xml']).toBeDefined();
    expect(sheet).toContain('inlineStr');
    expect(sheet).not.toContain('<f>');
    expect(generated.contentType).toContain('spreadsheetml.sheet');
  });

  it('creates a valid PDF document', () => {
    const generated = generateReportExport(reports, 'pdf');

    expect(new TextDecoder().decode(generated.bytes.slice(0, 5))).toBe('%PDF-');
    expect(generated.contentType).toBe('application/pdf');
  });
});
