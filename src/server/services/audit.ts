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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function withAudit(tx: any, data: AuditData): Promise<void> {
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
