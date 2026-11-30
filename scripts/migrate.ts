import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import * as dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config({ path: '.env.local' });
dotenv.config();

const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL_UNPOOLED atau DATABASE_URL wajib diisi untuk migrasi.');

const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 10_000 });
const migrationsDir = path.join(process.cwd(), 'migrations');
const migrationTable = '_e_resik_migrations';
const applicationTables = [
  'users', 'sessions', 'accounts', 'verifications', 'wilayah', 'kategori', 'pelanggan', 'tarif',
  'tagihan', 'pembayaran', 'tunggakan', 'setoran', 'setoran_detail', 'buku_kas', 'kas_transaksi',
  'keluhan', 'pengangkutan', 'penyuluhan', 'pengumuman', 'audit_log', 'nomor_urut',
  'outbox_notifikasi', 'settings',
];

async function migrate() {
  const client = await pool.connect();
  let lockAcquired = false;
  try {
    await client.query('SELECT pg_advisory_lock($1)', [7419032026]);
    lockAcquired = true;

    const tracking = await client.query("SELECT to_regclass('public._e_resik_migrations') AS table_name");
    if (!tracking.rows[0]?.table_name) {
      const existing = await client.query(
        "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename = ANY($1::text[])",
        [applicationTables]
      );
      if (existing.rowCount > 0) {
        throw new Error(
          'Database sudah memiliki tabel aplikasi (' + existing.rows.map((r) => r.tablename).join(', ') +
          ') tetapi belum memiliki catatan migrasi. Migrasi dihentikan agar struktur/data lama tidak tertimpa. ' +
          'Diperlukan audit dan baseline khusus.'
        );
      }
    }

    await client.query(
      'CREATE TABLE IF NOT EXISTS ' + migrationTable +
      ' (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())'
    );

    const names = (await readdir(migrationsDir))
      .filter((name) => /^\d+_[a-z0-9_]+\.sql$/i.test(name))
      .sort();
    if (names.length === 0) throw new Error('Tidak ada berkas migrasi SQL.');

    for (const name of names) {
      const sql = await readFile(path.join(migrationsDir, name), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      const previous = await client.query(
        'SELECT checksum FROM ' + migrationTable + ' WHERE name = $1',
        [name]
      );
      if (previous.rowCount) {
        if (previous.rows[0].checksum !== checksum) {
          throw new Error('Checksum ' + name + ' berubah setelah diterapkan. Buat migrasi baru, jangan edit migrasi lama.');
        }
        console.log('SKIP ' + name + ' (sudah diterapkan)');
        continue;
      }

      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO ' + migrationTable + ' (name, checksum) VALUES ($1, $2)', [name, checksum]);
        await client.query('COMMIT');
        console.log('APPLIED ' + name);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
    console.log('Migrasi database selesai.');
  } finally {
    if (lockAcquired) await client.query('SELECT pg_advisory_unlock($1)', [7419032026]).catch(() => undefined);
    client.release();
    await pool.end();
  }
}

migrate().catch((error) => {
  console.error('Migrasi database gagal:', error);
  process.exitCode = 1;
});
