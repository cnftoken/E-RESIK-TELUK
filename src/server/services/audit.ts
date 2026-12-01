import { and, count, desc, eq, gte, ilike, lte, or } from 'drizzle-orm';

import { db } from '@/db';
import { auditLog, users } from '@/db/schema';
import { WIB_TIMEZONE } from '@/lib/wib';
import { fromZonedTime } from 'date-fns-tz';

export interface AuditData {
  userId: string;
  aksi: string;
  entitas: string;
  entitasId: string;
  dataLama?: Record<string, unknown>;
  dataBaru?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

type AuditExecutor = Pick<typeof db, 'insert'>;

export async function withAudit(tx: AuditExecutor, data: AuditData): Promise<void> {
  await tx.insert(auditLog).values({
    userId: data.userId,
    action: data.aksi,
    entity: data.entitas,
    entityId: data.entitasId,
    oldData: data.dataLama ? JSON.stringify(data.dataLama) : null,
    newData: data.dataBaru ? JSON.stringify(data.dataBaru) : null,
    ipAddress: data.ipAddress ?? null,
    userAgent: data.userAgent ?? null,
  });
}

export async function createAuditLog(data: AuditData): Promise<void> {
  await db.insert(auditLog).values({
    userId: data.userId,
    action: data.aksi,
    entity: data.entitas,
    entityId: data.entitasId,
    oldData: data.dataLama ? JSON.stringify(data.dataLama) : null,
    newData: data.dataBaru ? JSON.stringify(data.dataBaru) : null,
    ipAddress: data.ipAddress ?? null,
    userAgent: data.userAgent ?? null,
  });
}

export interface AuditLogRow {
  id: string;
  userId: string | null;
  userName: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  ipAddress: string | null;
  createdAt: Date;
}

export interface AuditLogListParams {
  page: number;
  pageSize: number;
  search?: string;
  actor?: string;
  action?: string;
  entity?: string;
  from?: string;
  to?: string;
}

export async function listAuditLogs({
  page,
  pageSize,
  search,
  actor,
  action,
  entity,
  from,
  to,
}: AuditLogListParams): Promise<{ rows: AuditLogRow[]; total: number }> {
  const offset = (page - 1) * pageSize;
  const conditions = [];
  if (search) {
    conditions.push(
      or(ilike(auditLog.action, `%${search}%`), ilike(auditLog.entity, `%${search}%`))
    );
  }
  if (actor) conditions.push(ilike(users.name, `%${actor}%`));
  if (action) conditions.push(ilike(auditLog.action, `%${action}%`));
  if (entity) conditions.push(ilike(auditLog.entity, `%${entity}%`));
  if (from && /^\\d{4}-\\d{2}-\\d{2}$/.test(from)) {
    conditions.push(gte(auditLog.createdAt, fromZonedTime(`${from}T00:00:00`, WIB_TIMEZONE)));
  }
  if (to && /^\\d{4}-\\d{2}-\\d{2}$/.test(to)) {
    conditions.push(lte(auditLog.createdAt, fromZonedTime(`${to}T23:59:59.999`, WIB_TIMEZONE)));
  }
  const where = conditions.length ? and(...conditions) : undefined;

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: auditLog.id,
        userId: auditLog.userId,
        userName: users.name,
        action: auditLog.action,
        entity: auditLog.entity,
        entityId: auditLog.entityId,
        ipAddress: auditLog.ipAddress,
        createdAt: auditLog.createdAt,
      })
      .from(auditLog)
      .leftJoin(users, eq(auditLog.userId, users.id))
      .where(where)
      .orderBy(desc(auditLog.createdAt))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ value: count() })
      .from(auditLog)
      .leftJoin(users, eq(auditLog.userId, users.id))
      .where(where),
  ]);

  return { rows, total: totalRows[0]?.value ?? 0 };
}
