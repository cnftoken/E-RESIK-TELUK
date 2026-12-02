import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';

import { db } from '@/db';
import { setoran, users } from '@/db/schema';
import { getServerSession } from '@/lib/auth-server';
import { Permission, SetoranStatus, UserRole, hasPermission } from '@/lib/domain';

function csvCell(value: string | number | bigint | null): string {
  let text = String(value ?? '');
  if (/^[-=+@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const session = await getServerSession();
  if (
    !session?.user ||
    !(
      hasPermission(session.user.role as UserRole, Permission.SETORAN_AJUHKAN) ||
      hasPermission(session.user.role as UserRole, Permission.SETORAN_VERIFIKASI)
    )
  ) {
    return NextResponse.json({ error: 'Tidak berhak mengakses' }, { status: 403 });
  }

  const params = request.nextUrl.searchParams;
  const search = params.get('search')?.trim() ?? '';
  const status = params.get('status') ?? '';
  const periode = params.get('periode') ?? '';

  const conditions = [];
  if (search) {
    conditions.push(
      or(ilike(setoran.nomorSetoran, `%${search}%`), ilike(users.name, `%${search}%`))!
    );
  }
  if (status && Object.values(SetoranStatus).includes(status as SetoranStatus)) {
    conditions.push(eq(setoran.status, status as SetoranStatus));
  }
  if (/^\d{4}-\d{2}$/.test(periode)) {
    conditions.push(eq(setoran.periode, periode));
  }
  if (session.user.role === UserRole.SEKSI_IURAN) {
    conditions.push(eq(setoran.petugasId, session.user.id));
  }

  const rows = await db
    .select({
      periode: setoran.periode,
      petugasId: setoran.petugasId,
      petugas: users.name,
      totalTercatat: setoran.totalNominal,
      totalDisetor: setoran.totalDisetor,
      status: setoran.status,
    })
    .from(setoran)
    .leftJoin(users, eq(setoran.petugasId, users.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(setoran.periode), users.name);

  const grouped = new Map<
    string,
    {
      periode: string;
      petugas: string;
      jumlahSetoran: number;
      totalTercatat: bigint;
      totalDisetor: bigint;
      totalTercatatTereconciled: bigint;
      belumDirekonsiliasi: number;
      jumlahSelisih: number;
    }
  >();

  for (const row of rows) {
    const key = `${row.periode}:${row.petugasId}`;
    const current = grouped.get(key) ?? {
      periode: row.periode,
      petugas: row.petugas ?? '-',
      jumlahSetoran: 0,
      totalTercatat: 0n,
      totalDisetor: 0n,
      totalTercatatTereconciled: 0n,
      belumDirekonsiliasi: 0,
      jumlahSelisih: 0,
    };
    current.jumlahSetoran += 1;
    current.totalTercatat += row.totalTercatat;
    if (row.totalDisetor === null) current.belumDirekonsiliasi += 1;
    else {
      current.totalDisetor += row.totalDisetor;
      current.totalTercatatTereconciled += row.totalTercatat;
    }
    if (row.status === SetoranStatus.SELISIH) current.jumlahSelisih += 1;
    grouped.set(key, current);
  }

  const header = [
    'Periode',
    'Petugas',
    'Jumlah Setoran',
    'Total Tercatat (Rp)',
    'Total Disetor Terisi (Rp)',
    'Selisih Agregat (Rp)',
    'Setoran Belum Direkonsiliasi',
    'Jumlah Setoran Selisih',
  ];
  const records = [...grouped.values()].map((item) => [
    item.periode,
    item.petugas,
    item.jumlahSetoran,
    item.totalTercatat,
    item.totalDisetor,
    item.totalDisetor - item.totalTercatatTereconciled,
    item.belumDirekonsiliasi,
    item.jumlahSelisih,
  ]);
  const csv = [header, ...records].map((record) => record.map(csvCell).join(',')).join('\r\n');

  return new NextResponse('\uFEFF' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="rekap-setoran-per-petugas.csv"',
      'Cache-Control': 'private, no-store',
    },
  });
}
