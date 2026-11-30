import { db } from '@/db';
import { auditLog } from '@/db/schema';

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

export async function withAudit(tx: any, data: AuditData): Promise<void> { // any: tx can be db or transaction (PgTransaction)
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
