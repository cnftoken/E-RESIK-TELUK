import { NextResponse } from 'next/server';

import { UserRole } from '@/lib/domain';
import { getServerSession } from '@/lib/auth-server';
import { listAuditLogs } from '@/server/services/audit';

function csvCell(value: string | number | Date | null): string {
  if (value === null) return '';
  const raw = value instanceof Date ? value.toISOString() : String(value);
  const safe = /^[=+@\\-\\t\\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  const session = await getServerSession();
  if (
    !session?.user ||
    ![UserRole.KETUA, UserRole.BENDAHARA].includes(session.user.role as UserRole)
  ) {
    return NextResponse.json({ error: 'Tidak berwenang mengekspor audit' }, { status: 403 });
  }

  const params = new URL(request.url).searchParams;
  const filters = {
    search: params.get('search') || undefined,
    actor: params.get('actor') || undefined,
    action: params.get('action') || undefined,
    entity: params.get('entity') || undefined,
    from: params.get('from') || undefined,
    to: params.get('to') || undefined,
  };

  const pageSize = 10000;
  const firstPage = await listAuditLogs({ ...filters, page: 1, pageSize });
  const rows = [...firstPage.rows];
  const totalPages = Math.ceil(firstPage.total / pageSize);

  for (let page = 2; page <= totalPages; page += 1) {
    const result = await listAuditLogs({ ...filters, page, pageSize });
    rows.push(...result.rows);
  }

  const header = ['Waktu (UTC)', 'Aktor', 'Aksi', 'Entitas', 'ID Entitas', 'Alamat IP'];
  const records = rows.map((row) =>
    [
      row.createdAt,
      row.userName,
      row.action,
      row.entity,
      row.entityId,
      row.ipAddress,
    ]
      .map(csvCell)
      .join(',')
  );
  const csv = ['\\uFEFF' + header.map(csvCell).join(','), ...records].join('\\r\\n');

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="audit-log.csv"',
      'Cache-Control': 'private, no-store',
    },
  });
}
