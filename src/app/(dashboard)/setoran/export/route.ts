import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';

import { db } from '@/db';
import { setoran, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { SetoranStatus } from '@/lib/domain';

function csvCell(value: string | number | bigint | Date | null): string {
  let text = value instanceof Date ? value.toISOString() : String(value ?? '');
  if (/^[=+@\\-\\t\\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const session = await getServerSession();
  if (!session?.user || !['SUPER_ADMIN', 'ADMIN', 'PETUGAS'].includes(session.user.role)) {
    return NextResponse.json({ error: 'Tidak berhak mengakses' }, { status: 403 });
  }

  const params = request.nextUrl.searchParams;
  const search = params.get('search')?.trim() ?? '';
  const status = params.get('status') ?? '';
  const periode = params.get('periode') ?? '';

  const conditions = [];
  if (search) {
    conditions.push(or(ilike(setoran.nomorSetoran, `%${search}%`), ilike(users.name, `%${search}%`))!);
  }
  if (status && Object.values(SetoranStatus).includes(status as SetoranStatus)) {
    conditions.push(eq(setoran.status, status as SetoranStatus));
  }
  if (/^\\d{4}-\\d{2}$/.test(periode)) {
    conditions.push(eq(setoran.periode, periode));
  }
  if (session.user.role === 'PETUGAS') {
    conditions.push(eq(setoran.petugasId, session.user.id));
  }

  const rows = await db
    .select({
      nomorSetoran: setoran.nomorSetoran,
      periode: setoran.periode,
      petugas: users.name,
      totalTercatat: setoran.totalNominal,
      totalDisetor: setoran.totalDisetor,
      alasanSelisih: setoran.alasanSelisih,
      status: setoran.status,
      disetorPada: setoran.disetorPada,
      diverifikasiPada: setoran.diverifikasiPada,
    })
    .from(setoran)
    .leftJoin(users, eq(setoran.petugasId, users.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(setoran.disetorPada));

  const header = [
    'Nomor Setoran',
    'Periode',
    'Petugas',
    'Total Tercatat (Rp)',
    'Total Disetor (Rp)',
    'Selisih (Rp)',
    'Alasan Selisih',
    'Status',
    'Tanggal Setor',
    'Tanggal Verifikasi',
  ];
  const records = rows.map((row) => {
    const difference =
      row.totalDisetor === null ? '' : (row.totalDisetor - row.totalTercatat).toString();
    return [
      row.nomorSetoran,
      row.periode,
      row.petugas,
      row.totalTercatat,
      row.totalDisetor,
      difference,
      row.alasanSelisih,
      row.status,
      row.disetorPada,
      row.diverifikasiPada,
    ];
  });
  const csv = [header, ...records].map((record) => record.map(csvCell).join(',')).join('\\r\\n');

  return new NextResponse('\\uFEFF' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="rekap-setoran.csv"',
      'Cache-Control': 'no-store',
    },
  });
}
