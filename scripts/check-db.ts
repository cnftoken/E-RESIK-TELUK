import { randomUUID } from 'node:crypto';
import { execSync } from 'node:child_process';
import * as dotenv from 'dotenv';
import { Pool } from 'pg';

import {
  BukuKasStatus,
  KendalaOperasionalStatus,
  JobRunStatus,
  KeluhanStatus,
  PembayaranMetode,
  PelangganStatus,
  PengangkutanStatus,
  PengumumanJenis,
  PengangkutanRealisasiStatus,
  PenyuluhanJenis,
  PenyuluhanStatus,
  PermintaanPersetujuanStatus,
  PendaftaranWargaStatus,
  SetoranStatus,
  StatusPembayaran,
  StatusLayananPelanggan,
  TagihanStatus,
  TarifStatus,
  TunggakanStatus,
  UserRole,
} from '@/lib/domain';

dotenv.config({ path: '.env.local' });
dotenv.config();

const expectedTables = [
  'users',
  'sessions',
  'accounts',
  'verifications',
  'user_invitation',
  'user_registration_request',
  'registration_attempt',
  'wilayah',
  'kategori',
  'pelanggan',
  'tarif',
  'tagihan',
  'pembayaran',
  'tunggakan',
  'tunggakan_tindak_lanjut',
  'setoran',
  'setoran_detail',
  'buku_kas',
  'kas_transaksi',
  'pengeluaran_keuangan',
  'keluhan',
  'pengangkutan',
  'penyuluhan',
  'pengumuman',
  'audit_log',
  'nomor_urut',
  'outbox_notifikasi',
  'settings',
  'pembayaran_alokasi',
  'kredit_ledger',
  'setoran_pembayaran',
  'pembayaran_rekonsiliasi',
  'tagihan_saldo_historis',
  'pembayaran_alokasi_reversal',
  'periode_kunci',
  'job_run',
  'permintaan_persetujuan',
  'login_attempt',
  'report_export_job',
  'report_export_rate_limit',
  'rute',
  'kendaraan',
  'petugas_lapangan',
  'kendala_operasional',
  'kegiatan_peserta',
];

const expectedMigrations = [
  '0000_initial_schema.sql',
  '0001_better_auth_user_model.sql',
  '0002_setoran_reconciliation.sql',
  '0003_prd_constraints_and_indexes.sql',
  '0004_normalized_payment_ledger.sql',
  '0005_payment_status_and_methods.sql',
  '0006_payment_integrity_guards.sql',
  '0007_daily_setoran_uniqueness.sql',
  '0008_invoice_allocation_reversals.sql',
  '0009_prd_invoice_status_lifecycle.sql',
  '0010_prd_role_and_foundation_alignment.sql',
  '0011_login_attempt.sql',
  '0012_pengumuman_target_archive.sql',
  '0013_user_invitation.sql',
  '0014_pengaturan_snapshot_tagihan.sql',
  '0015_pengaturan_defaults_backfill.sql',
  '0016_report_export_jobs.sql',
  '0017_report_export_rate_limit.sql',
  '0018_audit_log_entity_id_text.sql',
  '0019_warga_account_link.sql',
  '0020_transport_region.sql',
  '0021_operasional_and_penyuluhan.sql',
  '0022_warga_self_registration.sql',
  '0023_optional_resident_customer_link.sql',
  '0024_resident_registration_category.sql',
  '0025_resident_registration_customer_number.sql',
  '0026_self_service_customer_accounts.sql',
  '0027_better_auth_admin_password_reset.sql',
  '0028_case_insensitive_customer_email.sql',
  '0029_registration_integrity_constraints.sql',
  '0030_customer_service_lifecycle.sql',
  '0031_modul_keuangan_pengeluaran.sql',
  '0032_operasional_vehicle_region.sql',
  '0033_keluhan_category_routing.sql',
  '0034_tunggakan_follow_up_history.sql',
  '0035_tunggakan_follow_up_append_only.sql',
];

const expectedEnums: Record<string, string[]> = {
  user_role: Object.values(UserRole),
  pelanggan_status: Object.values(PelangganStatus),
  status_layanan_pelanggan: Object.values(StatusLayananPelanggan),
  tarif_status: Object.values(TarifStatus),
  tagihan_status: Object.values(TagihanStatus),
  pembayaran_metode: Object.values(PembayaranMetode),
  status_pembayaran: Object.values(StatusPembayaran),
  tunggakan_status: Object.values(TunggakanStatus),
  setoran_status: Object.values(SetoranStatus),
  buku_kas_status: Object.values(BukuKasStatus),
  keluhan_status: Object.values(KeluhanStatus),
  pengumuman_jenis: Object.values(PengumumanJenis),
  pengangkutan_status: Object.values(PengangkutanStatus),
  pengangkutan_realisasi_status: Object.values(PengangkutanRealisasiStatus),
  kendala_operasional_status: Object.values(KendalaOperasionalStatus),
  penyuluhan_jenis: Object.values(PenyuluhanJenis),
  penyuluhan_status: Object.values(PenyuluhanStatus),
  permintaan_persetujuan_status: Object.values(PermintaanPersetujuanStatus),
  job_run_status: Object.values(JobRunStatus),
  pendaftaran_warga_status: Object.values(PendaftaranWargaStatus),
};

const expectedConstraints = [
  'tagihan_dibayar_bounds',
  'pembayaran_nominal_positive',
  'setoran_total_disetor_nonnegative',
  'setoran_selisih_requires_reason',
  'pembayaran_alokasi_payment_invoice_unique',
  'pembayaran_alokasi_nominal_positive',
  'setoran_pembayaran_nominal_positive',
  'kredit_ledger_tipe_check',
  'kredit_ledger_mutasi_nonzero',
  'pembayaran_rekonsiliasi_completion_check',
  'setoran_pembayaran_pembayaran_id_key',
  'tagihan_saldo_historis_nonnegative',
  'pembayaran_alokasi_reversal_nominal_positive',
  'pembayaran_alokasi_reversal_pembayaran_alokasi_id_key',
  'pembayaran_alokasi_reversal_reason_check',
  'report_export_job_format_check',
  'report_export_job_status_check',
  'report_export_job_row_count_check',
  'report_export_job_attempts_check',
  'report_export_rate_limit_count_check',
  'kendaraan_kapasitas_check',
  'pengangkutan_dokumentasi_check',
  'penyuluhan_dokumentasi_check',
  'user_registration_review_fields_check',
  'registration_attempt_count_check',
  'pengeluaran_keuangan_jenis_check',
  'pengeluaran_keuangan_nominal_positive',
  'pengeluaran_keuangan_periode_check',
  'pengeluaran_keuangan_gaji_fields_check',
  'pengeluaran_keuangan_tanggal_periode_check',
  'keluhan_kategori_check',
  'tunggakan_tindak_lanjut_hasil_check',
  'tunggakan_tindak_lanjut_catatan_check',
];

const expectedIndexes = [
  'setoran_detail_pembayaran_idx',
  'pelanggan_wilayah_status_idx',
  'pelanggan_nama_trgm_idx',
  'tagihan_periode_status_idx',
  'pembayaran_dicatat_pada_idx',
  'audit_log_entity_idx',
  'pembayaran_alokasi_tagihan_idx',
  'kredit_ledger_pelanggan_created_idx',
  'kredit_ledger_pembayaran_idx',
  'setoran_pembayaran_setoran_idx',
  'pembayaran_rekonsiliasi_status_idx',
  'pembayaran_status_tanggal_idx',
  'setoran_one_active_per_officer_day_idx',
  'pembayaran_alokasi_reversal_tagihan_idx',
  'report_export_job_user_requested_idx',
  'report_export_job_status_requested_idx',
  'report_export_job_expires_idx',
  'user_invitation_email_idx',
  'user_invitation_token_hash_idx',
  'user_invitation_expires_idx',
  'user_invitation_accepted_idx',
  'pelanggan_user_id_idx',
  'user_invitation_pending_pelanggan_idx',
  'user_registration_request_user_idx',
  'user_registration_request_status_idx',
  'user_registration_request_pending_customer_idx',
  'user_registration_request_pending_user_idx',
  'registration_attempt_window_started_idx',
  'pengangkutan_target_wilayah_idx',
  'rute_wilayah_idx',
  'rute_aktif_idx',
  'kendaraan_aktif_idx',
  'kendaraan_wilayah_idx',
  'keluhan_kategori_status_idx',
  'petugas_lapangan_wilayah_idx',
  'petugas_lapangan_aktif_idx',
  'pengangkutan_kendaraan_jadwal_unique',
  'kendala_operasional_status_wilayah_idx',
  'kendala_operasional_pengangkutan_idx',
  'kegiatan_peserta_kegiatan_idx',
  'kegiatan_peserta_pelanggan_idx',
  'kegiatan_peserta_unique_customer_idx',
  'pelanggan_nik_hash_idx',
  'pelanggan_no_telp_hash_idx',
  'users_email_lower_idx',
  'pelanggan_email_lower_idx',
  'pengeluaran_keuangan_periode_tanggal_idx',
  'pengeluaran_keuangan_jenis_idx',
  'pengeluaran_keuangan_gaji_unik_idx',
  'tunggakan_tindak_lanjut_parent_date_idx',
  'tunggakan_tindak_lanjut_petugas_idx',
];

function requireDisposableLocalDatabase(): string {
  const connectionString = process.env.CHECK_DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      'CHECK_DATABASE_URL wajib diisi. Gunakan database PostgreSQL lokal khusus dengan akhiran _test atau _ci.'
    );
  }
  if (process.env.CHECK_DB_ALLOW_RESET !== 'true') {
    throw new Error(
      'Pemeriksaan akan menghapus schema public target. Set CHECK_DB_ALLOW_RESET=true hanya untuk database disposable.'
    );
  }

  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('CHECK_DATABASE_URL harus berupa URL PostgreSQL yang valid.');
  }

  if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname.toLowerCase())) {
    throw new Error('Pemeriksaan database dibatasi hanya untuk PostgreSQL lokal.');
  }
  const databaseName = decodeURIComponent(url.pathname.slice(1));
  if (!/(?:_test|_ci)$/.test(databaseName)) {
    throw new Error('Nama database CHECK_DATABASE_URL harus berakhiran _test atau _ci.');
  }

  process.env.DATABASE_URL = connectionString;
  process.env.DATABASE_URL_UNPOOLED = connectionString;
  process.env.DB_DRIVER = 'pg';
  return connectionString;
}

function runMigration(): void {
  execSync('pnpm db:migrate', {
    cwd: process.cwd(),
    encoding: 'utf8',
    stdio: 'inherit',
    env: { ...process.env },
  });
}

async function resetDisposableDatabase(connectionString: string): Promise<void> {
  const pool = new Pool({ connectionString, max: 1 });
  try {
    await pool.query('DROP SCHEMA public CASCADE');
    await pool.query('CREATE SCHEMA public');
  } finally {
    await pool.end();
  }
}

function getPostgresErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined;
  return typeof error.code === 'string' ? error.code : undefined;
}

async function expectConstraintViolation(
  pool: Pool,
  query: string,
  values: unknown[],
  expectedCode: string,
  description: string
): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    let actualCode: string | undefined;
    try {
      await client.query(query, values);
    } catch (error) {
      actualCode = getPostgresErrorCode(error);
    }
    await client.query('ROLLBACK');

    if (actualCode !== expectedCode) {
      throw new Error(
        `${description}: expected SQLSTATE ${expectedCode}, received ${actualCode ?? 'no error'}`
      );
    }
    console.log(`✓ ${description} rejects invalid data (${expectedCode})`);
  } finally {
    client.release();
  }
}

async function verifyAuditLogAppendOnly(pool: Pool): Promise<void> {
  const client = await pool.connect();
  try {
    for (const operation of ['UPDATE', 'DELETE'] as const) {
      await client.query('BEGIN');
      const inserted = await client.query<{ id: string }>(
        "INSERT INTO public.audit_log (action, entity) VALUES ('constraint-test', 'audit_log') RETURNING id"
      );
      const auditId = inserted.rows[0]?.id;
      if (!auditId) {
        await client.query('ROLLBACK');
        throw new Error('Audit log test row was not created.');
      }

      let actualCode: string | undefined;
      try {
        if (operation === 'UPDATE') {
          await client.query('UPDATE public.audit_log SET action = $1 WHERE id = $2', [
            'mutated',
            auditId,
          ]);
        } else {
          await client.query('DELETE FROM public.audit_log WHERE id = $1', [auditId]);
        }
      } catch (error) {
        actualCode = getPostgresErrorCode(error);
      }
      await client.query('ROLLBACK');

      if (actualCode !== 'P0001') {
        throw new Error(
          `Audit log append-only trigger expected SQLSTATE P0001 for ${operation}, received ${actualCode ?? 'no error'}`
        );
      }
      console.log(`✓ Audit log rejects ${operation} operations`);
    }
  } finally {
    client.release();
  }
}

async function seedFixture(pool: Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO public.wilayah (id, kode, nama) VALUES
        ('11111111-1111-1111-1111-111111111111', 'FIX-W', 'Wilayah Uji')`
    );
    await client.query(
      `INSERT INTO public.kategori (id, kode, nama) VALUES
        ('22222222-2222-2222-2222-222222222222', 'FIX-K', 'Kategori Uji')`
    );
    await client.query(
      `INSERT INTO public.users (id, email, name, role) VALUES
        ('33333333-3333-3333-3333-333333333333', 'fixture@example.test', 'Pengguna Uji', 'bendahara')`
    );
    await client.query(
      `INSERT INTO public.pelanggan (id, nomor_pelanggan, nama, nik_encrypted, nik_iv, nik_auth_tag, alamat, rt, rw, wilayah_id, kategori_id)
       VALUES ('44444444-4444-4444-4444-444444444444', 'FIX-PLG', 'Pelanggan Uji', 'x', 'x', 'x', 'Alamat Uji', '01', '01',
        '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')`
    );
    await client.query(
      `INSERT INTO public.tarif (id, kode, nama, kategori_id, nominal, status, berlaku_mulai)
       VALUES ('55555555-5555-5555-5555-555555555555', 'FIX-TRF', 'Tarif Uji',
        '22222222-2222-2222-2222-222222222222', 1000, 'disetujui', now())`
    );
    await client.query(
      `INSERT INTO public.buku_kas (id, periode) VALUES
        ('66666666-6666-6666-6666-666666666666', '2099-01')`
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function verifyConstraintBehavior(pool: Pool): Promise<void> {
  await expectConstraintViolation(
    pool,
    `INSERT INTO public.tagihan
      (nomor_tagihan, pelanggan_id, tarif_id, periode, nominal, dibayar, jatuh_tempo)
     VALUES ('CHECK-TAGIHAN-BOUNDS', '44444444-4444-4444-4444-444444444444',
      '55555555-5555-5555-5555-555555555555', '2099-01', 100, 101, now())`,
    [],
    '23514',
    'Tagihan dibayar bounds'
  );

  await expectConstraintViolation(
    pool,
    `INSERT INTO public.pembayaran
      (nomor_pembayaran, tagihan_id, pelanggan_id, nominal, idempotency_key, dicatat_oleh)
     VALUES ('CHECK-PEMBAYARAN-NOMINAL', gen_random_uuid(),
      '44444444-4444-4444-4444-444444444444', 0,
      'CHECK-IDEMPOTENCY-NOMINAL', gen_random_uuid())`,
    [],
    '23514',
    'Pembayaran nominal positive'
  );

  await expectConstraintViolation(
    pool,
    `INSERT INTO public.setoran_detail (setoran_id, pembayaran_id, nominal)
     VALUES (gen_random_uuid(), $1::uuid, 100), (gen_random_uuid(), $1::uuid, 100)`,
    [randomUUID()],
    '23505',
    'Satu pembayaran hanya boleh masuk satu setoran'
  );

  await expectConstraintViolation(
    pool,
    `INSERT INTO public.kredit_ledger (pelanggan_id, tipe, mutasi, idempotency_key)
     VALUES ('44444444-4444-4444-4444-444444444444', 'penerimaan', 0, 'CHECK-KREDIT-ZERO')`,
    [],
    '23514',
    'Kredit ledger rejects zero mutation'
  );

  await verifyAuditLogAppendOnly(pool);
  await verifyTunggakanFollowUpAppendOnly(pool);
  await verifyCreditLedgerAppendOnly(pool);
}

async function verifyTunggakanFollowUpAppendOnly(pool: Pool): Promise<void> {
  const client = await pool.connect();
  try {
    for (const operation of ['UPDATE', 'DELETE'] as const) {
      await client.query('BEGIN');
      const arrears = await client.query<{ id: string }>(
        `INSERT INTO public.tunggakan
          (nomor_tunggakan, pelanggan_id, tagihan_ids, total_nominal, status)
         VALUES ($1, '44444444-4444-4444-4444-444444444444', ARRAY[]::uuid[], 1000, 'dalam_penagihan')
         RETURNING id`,
        [`CHECK-TNG-FOLLOW-UP-${randomUUID()}`]
      );
      const entry = await client.query<{ id: string }>(
        `INSERT INTO public.tunggakan_tindak_lanjut
          (tunggakan_id, petugas_id, tanggal, hasil, catatan)
         VALUES ($1, '33333333-3333-3333-3333-333333333333', now(), 'Bertemu warga', 'Warga menyanggupi pembayaran.')
         RETURNING id`,
        [arrears.rows[0].id]
      );

      let actualCode: string | undefined;
      try {
        if (operation === 'UPDATE') {
          await client.query(
            'UPDATE public.tunggakan_tindak_lanjut SET catatan = $1 WHERE id = $2',
            ['Catatan diubah', entry.rows[0].id]
          );
        } else {
          await client.query('DELETE FROM public.tunggakan_tindak_lanjut WHERE id = $1', [
            entry.rows[0].id,
          ]);
        }
      } catch (error) {
        actualCode = getPostgresErrorCode(error);
      }
      await client.query('ROLLBACK');

      if (actualCode !== 'P0001') {
        throw new Error(
          `Tunggakan follow-up history must reject ${operation}; received ${actualCode ?? 'no error'}`
        );
      }
      console.log(`✓ Tunggakan follow-up history rejects ${operation}`);
    }
  } finally {
    client.release();
  }
}

async function verifyCreditLedgerAppendOnly(pool: Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ledger = await client.query<{ id: string }>(
      "INSERT INTO public.kredit_ledger (pelanggan_id, tipe, mutasi, idempotency_key) VALUES ('44444444-4444-4444-4444-444444444444', 'penerimaan', 100, 'CHECK-CREDIT-APPEND-ONLY') RETURNING id"
    );
    let updateCode: string | undefined;
    try {
      await client.query('UPDATE public.kredit_ledger SET mutasi = 200 WHERE id = $1', [
        ledger.rows[0].id,
      ]);
    } catch (error) {
      updateCode = getPostgresErrorCode(error);
    }
    await client.query('ROLLBACK');
    if (updateCode !== 'P0001') {
      throw new Error(`Credit ledger must reject UPDATE; received ${updateCode ?? 'no error'}`);
    }
    console.log('✓ Credit ledger rejects UPDATE operations');
  } finally {
    client.release();
  }
}

async function verifyPaymentImmutability(pool: Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const invoice = await client.query<{ id: string }>(
      "INSERT INTO public.tagihan (nomor_tagihan, pelanggan_id, tarif_id, periode, nominal, dibayar, jatuh_tempo) VALUES ('CHECK-PAYMENT-INVOICE', '44444444-4444-4444-4444-444444444444', '55555555-5555-5555-5555-555555555555', '2099-02', 100, 100, now()) RETURNING id"
    );
    const payment = await client.query<{ id: string }>(
      "INSERT INTO public.pembayaran (nomor_pembayaran, tagihan_id, pelanggan_id, nominal, idempotency_key, dicatat_oleh) VALUES ('CHECK-PAYMENT-IMMUTABLE', $1, '44444444-4444-4444-4444-444444444444', 100, 'CHECK-PAYMENT-IMMUTABLE-KEY', gen_random_uuid()) RETURNING id",
      [invoice.rows[0].id]
    );
    await client.query(
      'INSERT INTO public.pembayaran_alokasi (pembayaran_id, tagihan_id, nominal) VALUES ($1, $2, 100)',
      [payment.rows[0].id, invoice.rows[0].id]
    );

    for (const operation of ['payment', 'allocation'] as const) {
      await client.query('SAVEPOINT mutation_test');
      let actualCode: string | undefined;
      try {
        if (operation === 'payment') {
          await client.query('UPDATE public.pembayaran SET nominal = 90 WHERE id = $1', [
            payment.rows[0].id,
          ]);
        } else {
          await client.query(
            'UPDATE public.pembayaran_alokasi SET nominal = 90 WHERE pembayaran_id = $1',
            [payment.rows[0].id]
          );
        }
      } catch (error) {
        actualCode = getPostgresErrorCode(error);
      }
      await client.query('ROLLBACK TO SAVEPOINT mutation_test');
      await client.query('RELEASE SAVEPOINT mutation_test');
      if (actualCode !== 'P0001') {
        throw new Error(
          `Payment ${operation} must reject mutation; received ${actualCode ?? 'no error'}`
        );
      }
    }
    await client.query('ROLLBACK');
    console.log('✓ Payment financial fields and allocations are immutable');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function verifyPaymentDistribution(pool: Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const customer = await client.query<{ id: string }>(
      "SELECT '44444444-4444-4444-4444-444444444444'::uuid AS id"
    );
    const validInvoice = await client.query<{ id: string }>(
      "INSERT INTO public.tagihan (nomor_tagihan, pelanggan_id, tarif_id, periode, nominal, dibayar, jatuh_tempo) VALUES ('CHECK-VALID-DIST-INVOICE', $1, '55555555-5555-5555-5555-555555555555', '2099-04', 100, 70, now()) RETURNING id",
      [customer.rows[0].id]
    );
    const validPayment = await client.query<{ id: string }>(
      "INSERT INTO public.pembayaran (nomor_pembayaran, tagihan_id, pelanggan_id, nominal, idempotency_key, dicatat_oleh) VALUES ('CHECK-VALID-DIST-PAYMENT', $1, $2, 100, 'CHECK-VALID-DIST-KEY', gen_random_uuid()) RETURNING id",
      [validInvoice.rows[0].id, customer.rows[0].id]
    );
    await client.query(
      'INSERT INTO public.pembayaran_alokasi (pembayaran_id, tagihan_id, nominal) VALUES ($1, $2, 70)',
      [validPayment.rows[0].id, validInvoice.rows[0].id]
    );
    await client.query(
      "INSERT INTO public.kredit_ledger (pelanggan_id, pembayaran_id, tipe, mutasi, idempotency_key) VALUES ($1, $2, 'penerimaan', 30, 'CHECK-VALID-DIST-CREDIT')",
      [customer.rows[0].id, validPayment.rows[0].id]
    );
    await client.query('COMMIT');
    console.log('✓ Balanced payment distribution is accepted');

    await client.query('BEGIN');
    const invoice = await client.query<{ id: string }>(
      "INSERT INTO public.tagihan (nomor_tagihan, pelanggan_id, tarif_id, periode, nominal, dibayar, jatuh_tempo) VALUES ('CHECK-DISTRIBUTION-INVOICE', '44444444-4444-4444-4444-444444444444', '55555555-5555-5555-5555-555555555555', '2099-03', 100, 80, now()) RETURNING id"
    );
    const payment = await client.query<{ id: string }>(
      "INSERT INTO public.pembayaran (nomor_pembayaran, tagihan_id, pelanggan_id, nominal, idempotency_key, dicatat_oleh) VALUES ('CHECK-DISTRIBUTION-PAYMENT', $1, '44444444-4444-4444-4444-444444444444', 100, 'CHECK-DISTRIBUTION-KEY', gen_random_uuid()) RETURNING id",
      [invoice.rows[0].id]
    );
    await client.query(
      'INSERT INTO public.pembayaran_alokasi (pembayaran_id, tagihan_id, nominal) VALUES ($1, $2, 80)',
      [payment.rows[0].id, invoice.rows[0].id]
    );
    let actualCode: string | undefined;
    try {
      await client.query('SET CONSTRAINTS ALL IMMEDIATE');
    } catch (error) {
      actualCode = getPostgresErrorCode(error);
    }
    await client.query('ROLLBACK');
    if (actualCode !== '23514') {
      throw new Error(
        `Unbalanced payment distribution must fail with 23514; received ${actualCode ?? 'no error'}`
      );
    }
    console.log('✓ Payment allocation and credit must equal the received amount');
  } finally {
    client.release();
  }
}

async function verifyMigration(connectionString: string): Promise<void> {
  const pool = new Pool({ connectionString, max: 1 });
  try {
    const tables = await pool.query<{ table_name: string }>(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
       ORDER BY table_name`
    );
    const actualTables = tables.rows.map((row) => row.table_name);
    const missingTables = expectedTables.filter((name) => !actualTables.includes(name));
    if (missingTables.length > 0) {
      throw new Error(`Tabel hasil migrasi tidak lengkap: ${missingTables.join(', ')}`);
    }

    const migrations = await pool.query<{ name: string }>(
      'SELECT name FROM public._e_resik_migrations ORDER BY name'
    );
    const applied = migrations.rows.map((row) => row.name);
    const missingMigrations = expectedMigrations.filter((name) => !applied.includes(name));
    if (missingMigrations.length > 0) {
      throw new Error(`Catatan migrasi tidak lengkap: ${missingMigrations.join(', ')}`);
    }

    const snapshotColumn = await pool.query(
      `SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'tagihan'
         AND column_name = 'pengaturan_snapshot'`
    );
    if (snapshotColumn.rowCount !== 1) {
      throw new Error('Kolom tagihan.pengaturan_snapshot tidak ditemukan.');
    }

    const auditEntityIdColumn = await pool.query<{ data_type: string }>(
      `SELECT data_type FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'audit_log'
         AND column_name = 'entity_id'`
    );
    if (auditEntityIdColumn.rows[0]?.data_type !== 'text') {
      throw new Error('Kolom audit_log.entity_id harus bertipe text.');
    }

    const settingsResult = await pool.query<{ value: string }>(
      "SELECT value FROM public.settings WHERE key = 'umum'"
    );
    if (settingsResult.rowCount !== 1) {
      throw new Error('Pengaturan umum default tidak dibuat oleh migrasi.');
    }
    const defaultSettings = JSON.parse(settingsResult.rows[0].value) as Record<string, unknown>;
    if (
      defaultSettings.tanggalJatuhTempo !== 10 ||
      defaultSettings.dendaAktif !== false ||
      defaultSettings.ambangPersetujuanPembatalan !== '500000'
    ) {
      throw new Error('Nilai default pengaturan umum tidak sesuai PRD BR-05, BR-06, dan BR-11.');
    }

    const enumResult = await pool.query<{ typname: string; labels: string[] }>(
      `SELECT t.typname, array_agg(e.enumlabel::text ORDER BY e.enumsortorder) AS labels
       FROM pg_type t
       JOIN pg_enum e ON e.enumtypid = t.oid
       JOIN pg_namespace n ON n.oid = t.typnamespace
       WHERE n.nspname = 'public'
       GROUP BY t.typname`
    );
    const actualEnums = new Map(enumResult.rows.map((row) => [row.typname, row.labels]));
    for (const [enumName, expectedValues] of Object.entries(expectedEnums)) {
      const actualValues = actualEnums.get(enumName);
      if (
        !actualValues ||
        JSON.stringify([...actualValues].sort()) !== JSON.stringify([...expectedValues].sort())
      ) {
        throw new Error(
          `Enum ${enumName} tidak cocok dengan domain. Expected ${JSON.stringify(expectedValues)}, received ${JSON.stringify(actualValues ?? [])}.`
        );
      }
    }
    if (actualEnums.size !== Object.keys(expectedEnums).length) {
      throw new Error(
        `Jumlah enum tidak sesuai. Diharapkan ${Object.keys(expectedEnums).length}, ditemukan ${actualEnums.size}.`
      );
    }

    const constraintResult = await pool.query<{ conname: string }>(
      `SELECT conname FROM pg_constraint
       WHERE conrelid IN (
         'public.tagihan'::regclass,
         'public.pembayaran'::regclass,
         'public.setoran'::regclass,
         'public.pembayaran_alokasi'::regclass,
         'public.kredit_ledger'::regclass,
         'public.setoran_pembayaran'::regclass,
         'public.pembayaran_rekonsiliasi'::regclass,
         'public.tagihan_saldo_historis'::regclass,
         'public.pembayaran_alokasi_reversal'::regclass,
         'public.report_export_job'::regclass,
         'public.report_export_rate_limit'::regclass,
         'public.kendaraan'::regclass,
         'public.pengangkutan'::regclass,
         'public.penyuluhan'::regclass,
         'public.user_registration_request'::regclass,
         'public.registration_attempt'::regclass,
         'public.pengeluaran_keuangan'::regclass,
         'public.keluhan'::regclass
       )`
    );
    const actualConstraints = new Set(constraintResult.rows.map((row) => row.conname));
    const missingConstraints = expectedConstraints.filter((name) => !actualConstraints.has(name));
    if (missingConstraints.length > 0) {
      throw new Error(`Constraint database tidak lengkap: ${missingConstraints.join(', ')}`);
    }

    const indexResult = await pool.query<{ indexname: string }>(
      "SELECT indexname FROM pg_indexes WHERE schemaname = 'public'"
    );
    const actualIndexes = new Set(indexResult.rows.map((row) => row.indexname));
    const missingIndexes = expectedIndexes.filter((name) => !actualIndexes.has(name));
    if (missingIndexes.length > 0) {
      throw new Error(`Indeks database tidak lengkap: ${missingIndexes.join(', ')}`);
    }

    const extensionResult = await pool.query(
      "SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm'"
    );
    if (extensionResult.rowCount !== 1) {
      throw new Error('Ekstensi pg_trgm tidak terpasang.');
    }

    const triggerResult = await pool.query<{ trigger_name: string }>(
      `SELECT trigger_name FROM information_schema.triggers
       WHERE event_object_schema = 'public'
         AND trigger_name = ANY($1::text[])`,
      [
        [
          'audit_log_append_only',
          'kredit_ledger_append_only',
          'pembayaran_financial_immutable',
          'pembayaran_alokasi_append_only',
          'pembayaran_distribution_check',
          'pembayaran_alokasi_distribution_check',
          'kredit_ledger_distribution_check',
          'pembayaran_alokasi_reversal_validate',
          'pembayaran_alokasi_reversal_append_only',
          'tagihan_saldo_historis_append_only',
          'tagihan_payment_balance_check',
          'pembayaran_alokasi_invoice_balance_check',
          'pembayaran_alokasi_reversal_invoice_balance_check',
          'tagihan_saldo_historis_no_insert',
          'pembayaran_reversal_state_check',
          'pembayaran_alokasi_reversal_state_check',
          'tunggakan_follow_up_append_only',
        ],
      ]
    );
    const actualTriggers = new Set(triggerResult.rows.map((row) => row.trigger_name));
    const requiredTriggers = [
      'audit_log_append_only',
      'kredit_ledger_append_only',
      'pembayaran_financial_immutable',
      'pembayaran_alokasi_append_only',
      'pembayaran_distribution_check',
      'pembayaran_alokasi_distribution_check',
      'kredit_ledger_distribution_check',
      'pembayaran_alokasi_reversal_validate',
      'pembayaran_alokasi_reversal_append_only',
      'tagihan_saldo_historis_append_only',
      'tagihan_payment_balance_check',
      'pembayaran_alokasi_invoice_balance_check',
      'pembayaran_alokasi_reversal_invoice_balance_check',
      'tagihan_saldo_historis_no_insert',
      'pembayaran_reversal_state_check',
      'pembayaran_alokasi_reversal_state_check',
      'tunggakan_follow_up_append_only',
    ];
    const missingTriggers = requiredTriggers.filter((name) => !actualTriggers.has(name));
    if (missingTriggers.length > 0) {
      throw new Error(`Trigger database tidak lengkap: ${missingTriggers.join(', ')}`);
    }

    await seedFixture(pool);
    await verifyConstraintBehavior(pool);
    await verifyPaymentImmutability(pool);
    await verifyPaymentDistribution(pool);

    console.log(`✓ ${actualTables.length} tabel ditemukan`);
    console.log(`✓ ${applied.length} migrasi tercatat`);
    console.log('✓ Snapshot tagihan dan default pengaturan umum sesuai PRD');
    console.log(`✓ ${actualEnums.size} enum cocok dengan domain`);
    console.log(`✓ ${expectedConstraints.length} constraint utama ditemukan`);
    console.log(`✓ ${expectedIndexes.length} indeks PRD ditemukan`);
    console.log('✓ pg_trgm dan audit append-only aktif');
  } finally {
    await pool.end();
  }
}

async function main(): Promise<void> {
  console.log('Memeriksa migrasi dari database kosong (hanya database lokal disposable).');
  const connectionString = requireDisposableLocalDatabase();

  await resetDisposableDatabase(connectionString);
  console.log('✓ Schema public database disposable direset');

  runMigration();
  runMigration(); // memastikan migrasi yang sudah diterapkan dilewati secara idempoten
  await verifyMigration(connectionString);

  console.log('✓ Pemeriksaan migrasi database selesai');
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Kesalahan tidak diketahui';
  console.error('Pemeriksaan database gagal:', message);
  process.exitCode = 1;
});
