import { randomUUID } from 'node:crypto';

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import * as schema from '@/db/schema';
import { listAuditLogs } from '@/server/services/audit';

const connectionString = process.env.CHECK_DATABASE_URL;
if (!connectionString) {
  throw new Error('CHECK_DATABASE_URL wajib diisi untuk test integrasi audit (FR-SYS).');
}

const pool = new Pool({ connectionString, max: 2 });
const db = drizzle(pool, { schema });

const userId = randomUUID();

async function reset(): Promise<void> {
  await pool.query('TRUNCATE public."audit_log" RESTART IDENTITY CASCADE');
}

beforeAll(async () => {
  await reset();
  await db.insert(schema.users).values({
    id: userId,
    email: `audit-${userId}@example.test`,
    name: 'Petugas Audit',
    role: 'bendahara',
  });
  await db.insert(schema.auditLog).values([
    { userId, action: 'pembayaran.create', entity: 'pembayaran', entityId: randomUUID() },
    { userId, action: 'tagihan.generate', entity: 'tagihan', entityId: randomUUID() },
  ]);
});

afterAll(async () => {
  await reset();
  await pool.end();
});

describe('listAuditLogs (FR-SYS audit append-only)', () => {
  it('mengembalikan catatan audit terbaru lebih dahulu', async () => {
    const { rows, total } = await listAuditLogs({ page: 1, pageSize: 25 });
    expect(total).toBeGreaterThanOrEqual(2);
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(rows[0].createdAt.getTime()).toBeGreaterThanOrEqual(rows[1].createdAt.getTime());
  });

  it('memfilter berdasarkan aksi', async () => {
    const { rows } = await listAuditLogs({ page: 1, pageSize: 25, search: 'tagihan' });
    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(rows.every((row) => row.action.includes('tagihan'))).toBe(true);
  });

  it('FR-SYS-02: memfilter berdasarkan aktor, aksi, dan entitas', async () => {
    const byActor = await listAuditLogs({ page: 1, pageSize: 25, actor: 'Petugas Audit' });
    const byAction = await listAuditLogs({ page: 1, pageSize: 25, action: 'pembayaran.create' });
    const byEntity = await listAuditLogs({ page: 1, pageSize: 25, entity: 'tagihan' });

    expect(byActor.rows.length).toBeGreaterThanOrEqual(2);
    expect(byActor.rows.every((row) => row.userName === 'Petugas Audit')).toBe(true);
    expect(byAction.rows.some((row) => row.action === 'pembayaran.create')).toBe(true);
    expect(byEntity.rows.some((row) => row.entity === 'tagihan')).toBe(true);
  });

  it('FR-SYS-02: memfilter rentang tanggal WIB', async () => {
    const { rows } = await listAuditLogs({
      page: 1,
      pageSize: 25,
      from: '2020-01-01',
      to: '2020-01-02',
    });

    expect(rows).toHaveLength(0);
  });
});
