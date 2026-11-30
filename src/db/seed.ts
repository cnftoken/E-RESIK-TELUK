import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
// eslint-disable-next-line import/order
import { hash } from 'bcryptjs';
import { eq, sql } from 'drizzle-orm';

import { db } from '@/db';
import * as schema from '@/db/schema';
import {
  UserRole,
  PelangganStatus,
  TarifStatus,
  TagihanStatus,
  PembayaranMetode,
  BukuKasStatus,
} from '@/lib/domain';
import { nowWIB, getCurrentPeriod, addDaysWIB } from '@/lib/wib';

async function seed() {
  console.log('🌱 Starting database seed...');

  // Clear existing data in reverse dependency order
  console.log('🧹 Clearing existing data...');
  await db.execute(sql`TRUNCATE TABLE 
    audit_log, 
    outbox_notifikasi, 
    penyuluhan, 
    pengangkutan, 
    pengumuman, 
    kas_transaksi, 
    buku_kas, 
    setoran_detail, 
    setoran, 
    tunggakan, 
    pembayaran, 
    tagihan, 
    pelanggan, 
    tarif, 
    kategori, 
    wilayah, 
    sessions, 
    verifications, 
    accounts, 
    users, 
    settings, 
    nomor_urut 
    RESTART IDENTITY CASCADE`);

  const passwordHash = await hash('password123', 12);

  console.log('👤 Creating users...');
  const [_superAdmin] = await db
    .insert(schema.users)
    .values({
      email: 'superadmin@e-resik-teluk.local',
      name: 'Super Admin',
      passwordHash,
      role: UserRole.SUPER_ADMIN,
      phone: '081234567890',
      address: 'Kantor Kelurahan Teluk',
      rt: '001',
      rw: '001',
      isActive: true,
      emailVerified: true,
    })
    .returning();

  const [admin] = await db
    .insert(schema.users)
    .values({
      email: 'admin@e-resik-teluk.local',
      name: 'Admin Kelurahan',
      passwordHash,
      role: UserRole.ADMIN,
      phone: '081234567891',
      address: 'Kantor Kelurahan Teluk',
      rt: '001',
      rw: '001',
      isActive: true,
      emailVerified: true,
    })
    .returning();

  const [petugas1] = await db
    .insert(schema.users)
    .values({
      email: 'petugas1@e-resik-teluk.local',
      name: 'Budi Santoso',
      passwordHash,
      role: UserRole.PETUGAS,
      phone: '081234567892',
      address: 'Jl. Mawar No. 10',
      rt: '002',
      rw: '001',
      isActive: true,
      emailVerified: true,
    })
    .returning();

  const [_petugas2] = await db
    .insert(schema.users)
    .values({
      email: 'petugas2@e-resik-teluk.local',
      name: 'Siti Rahayu',
      passwordHash,
      role: UserRole.PETUGAS,
      phone: '081234567893',
      address: 'Jl. Melati No. 5',
      rt: '003',
      rw: '001',
      isActive: true,
      emailVerified: true,
    })
    .returning();

  console.log('🏘️ Creating wilayah...');
  const [wilayah1] = await db
    .insert(schema.wilayah)
    .values({
      kode: 'TELUK',
      nama: 'Kelurahan Teluk',
      level: 1,
      isActive: true,
    })
    .returning();

  const [rw1] = await db
    .insert(schema.wilayah)
    .values({
      kode: 'TELUK-RW001',
      nama: 'RW 001',
      parentId: wilayah1.id,
      level: 2,
      isActive: true,
    })
    .returning();

  const [rt1] = await db
    .insert(schema.wilayah)
    .values({
      kode: 'TELUK-RW001-RT001',
      nama: 'RT 001',
      parentId: rw1.id,
      level: 3,
      isActive: true,
    })
    .returning();

  const [rt2] = await db
    .insert(schema.wilayah)
    .values({
      kode: 'TELUK-RW001-RT002',
      nama: 'RT 002',
      parentId: rw1.id,
      level: 3,
      isActive: true,
    })
    .returning();

  const [rt3] = await db
    .insert(schema.wilayah)
    .values({
      kode: 'TELUK-RW001-RT003',
      nama: 'RT 003',
      parentId: rw1.id,
      level: 3,
      isActive: true,
    })
    .returning();

  console.log('📂 Creating kategori...');
  const [kategoriRumah] = await db
    .insert(schema.kategori)
    .values({
      kode: 'RUMAH',
      nama: 'Rumah Tinggal',
      deskripsi: 'Tarif untuk rumah tinggal',
      isActive: true,
    })
    .returning();

  const [kategoriUsaha] = await db
    .insert(schema.kategori)
    .values({
      kode: 'USAHA',
      nama: 'Tempat Usaha',
      deskripsi: 'Tarif untuk tempat usaha/komersial',
      isActive: true,
    })
    .returning();

  const [kategoriTempatIbadah] = await db
    .insert(schema.kategori)
    .values({
      kode: 'IBADAH',
      nama: 'Tempat Ibadah',
      deskripsi: 'Tarif untuk tempat ibadah',
      isActive: true,
    })
    .returning();

  console.log('💰 Creating tarif...');
  const _currentPeriod = getCurrentPeriod();
  const [tarifRumah] = await db
    .insert(schema.tarif)
    .values({
      kode: 'TR-RUMAH-2024',
      nama: 'Tarif Rumah Tinggal 2024',
      kategoriId: kategoriRumah.id,
      nominal: 25000n,
      status: TarifStatus.DISETUJUI,
      berlakuMulai: nowWIB(),
      approvedBy: admin.id,
      approvedAt: nowWIB(),
    })
    .returning();

  const [tarifUsaha] = await db
    .insert(schema.tarif)
    .values({
      kode: 'TR-USAHA-2024',
      nama: 'Tarif Tempat Usaha 2024',
      kategoriId: kategoriUsaha.id,
      nominal: 50000n,
      status: TarifStatus.DISETUJUI,
      berlakuMulai: nowWIB(),
      approvedBy: admin.id,
      approvedAt: nowWIB(),
    })
    .returning();

  const [tarifIbadah] = await db
    .insert(schema.tarif)
    .values({
      kode: 'TR-IBADAH-2024',
      nama: 'Tarif Tempat Ibadah 2024',
      kategoriId: kategoriTempatIbadah.id,
      nominal: 10000n,
      status: TarifStatus.DISETUJUI,
      berlakuMulai: nowWIB(),
      approvedBy: admin.id,
      approvedAt: nowWIB(),
    })
    .returning();

  console.log('👥 Creating pelanggan...');
  const pelangganData = [
    {
      nomorPelanggan: 'PEL-001',
      nama: 'Ahmad Wijaya',
      nik: '3273010101800001',
      alamat: 'Jl. Mawar No. 10',
      rt: '001',
      rw: '001',
      wilayahId: rt1.id,
      kategoriId: kategoriRumah.id,
      status: PelangganStatus.AKTIF,
      noTelp: '081234567801',
      email: 'ahmad.wijaya@email.com',
      verifiedBy: admin.id,
    },
    {
      nomorPelanggan: 'PEL-002',
      nama: 'Siti Aminah',
      nik: '3273010101850002',
      alamat: 'Jl. Melati No. 5',
      rt: '002',
      rw: '001',
      wilayahId: rt2.id,
      kategoriId: kategoriRumah.id,
      status: PelangganStatus.AKTIF,
      noTelp: '081234567802',
      email: 'siti.aminah@email.com',
      verifiedBy: admin.id,
    },
    {
      nomorPelanggan: 'PEL-003',
      nama: 'Budi Santoso',
      nik: '3273010101900003',
      alamat: 'Jl. Anggrek No. 15',
      rt: '003',
      rw: '001',
      wilayahId: rt3.id,
      kategoriId: kategoriUsaha.id,
      status: PelangganStatus.AKTIF,
      noTelp: '081234567803',
      email: 'budi.santoso@email.com',
      verifiedBy: admin.id,
    },
    {
      nomorPelanggan: 'PEL-004',
      nama: 'Dewi Lestari',
      nik: '3273010101920004',
      alamat: 'Jl. Kenanga No. 8',
      rt: '001',
      rw: '001',
      wilayahId: rt1.id,
      kategoriId: kategoriRumah.id,
      status: PelangganStatus.AKTIF,
      noTelp: '081234567804',
      email: 'dewi.lestari@email.com',
      verifiedBy: admin.id,
    },
    {
      nomorPelanggan: 'PEL-005',
      nama: 'Masjid Al-Hidayah',
      nik: '3273010101800005',
      alamat: 'Jl. Dahlia No. 20',
      rt: '002',
      rw: '001',
      wilayahId: rt2.id,
      kategoriId: kategoriTempatIbadah.id,
      status: PelangganStatus.AKTIF,
      noTelp: '081234567805',
      email: 'masjid.alhidayah@email.com',
      verifiedBy: admin.id,
    },
  ];

  const createdPelanggan = [];
  for (const p of pelangganData) {
    const [created] = await db
      .insert(schema.pelanggan)
      .values({
        ...p,
        nikEncrypted: p.nik,
        nikIv: 'mock-iv',
        nikAuthTag: 'mock-tag',
        nikKeyVersion: 1,
        verifiedAt: nowWIB(),
      })
      .returning();
    createdPelanggan.push(created);
  }

  console.log('📋 Creating tagihan...');
  const period = getCurrentPeriod();
  const jatuhTempo = addDaysWIB(nowWIB(), 30);

  for (let i = 0; i < createdPelanggan.length; i++) {
    const pelanggan = createdPelanggan[i];
    const tarif =
      pelanggan.kategoriId === kategoriUsaha.id
        ? tarifUsaha
        : pelanggan.kategoriId === kategoriTempatIbadah.id
          ? tarifIbadah
          : tarifRumah;

    await db.insert(schema.tagihan).values({
      nomorTagihan: `TAG-${period.replace('-', '')}-${String(i + 1).padStart(4, '0')}`,
      pelangganId: pelanggan.id,
      tarifId: tarif.id,
      periode: period,
      nominal: tarif.nominal,
      dibayar: 0n,
      status: TagihanStatus.BELUM_BAYAR,
      jatuhTempo,
      diterbitkanPada: nowWIB(),
    });
  }

  console.log('💵 Creating sample pembayaran...');
  const [tagihan1] = await db
    .select()
    .from(schema.tagihan)
    .where(eq(schema.tagihan.pelangganId, createdPelanggan[0].id))
    .limit(1);

  if (tagihan1) {
    await db.insert(schema.pembayaran).values({
      nomorPembayaran: `BAY-${period.replace('-', '')}-${String(1).padStart(4, '0')}`,
      tagihanId: tagihan1.id,
      pelangganId: createdPelanggan[0].id,
      nominal: tagihan1.nominal,
      metode: PembayaranMetode.TUNAI,
      referensi: 'Tunai di kantor',
      idempotencyKey: `idem-${period}-${tagihan1.id}-1`,
      dicatatOleh: petugas1.id,
    });

    await db
      .update(schema.tagihan)
      .set({ dibayar: tagihan1.nominal, status: TagihanStatus.LUNAS })
      .where(eq(schema.tagihan.id, tagihan1.id));
  }

  console.log('🏦 Creating buku kas...');
  await db.insert(schema.bukuKas).values({
    periode: period,
    saldoAwal: 0n,
    totalPemasukan: 0n,
    totalPengeluaran: 0n,
    saldoAkhir: 0n,
    status: BukuKasStatus.DRAFT,
  });

  console.log('⚙️ Creating settings...');
  await db.insert(schema.settings).values([
    { key: 'app_name', value: 'E-RESIK-TELUK', description: 'Nama aplikasi' },
    { key: 'kelurahan_nama', value: 'Kelurahan Teluk', description: 'Nama kelurahan' },
    { key: 'kelurahan_alamat', value: 'Jl. Raya Teluk No. 1', description: 'Alamat kelurahan' },
    { key: 'denda_persen_per_bulan', value: '2', description: 'Persentase denda per bulan' },
    { key: 'denda_maksimal_persen', value: '50', description: 'Maksimal persentase denda' },
    { key: 'tagihan_jatuh_tempo_hari', value: '30', description: 'Jatuh tempo tagihan dalam hari' },
    { key: 'nomor_kuitansi_prefix', value: 'KWT', description: 'Prefix nomor kuitansi' },
    { key: 'nomor_tagihan_prefix', value: 'TAG', description: 'Prefix nomor tagihan' },
    { key: 'nomor_pembayaran_prefix', value: 'BAY', description: 'Prefix nomor pembayaran' },
    { key: 'nomor_setoran_prefix', value: 'STR', description: 'Prefix nomor setoran' },
    { key: 'nomor_tunggakan_prefix', value: 'TUNG', description: 'Prefix nomor tunggakan' },
    { key: 'nomor_tiket_prefix', value: 'TKT', description: 'Prefix nomor tiket keluhan' },
  ]);

  console.log('✅ Seed completed successfully!');
  console.log('\n📋 Login credentials:');
  console.log('Super Admin: superadmin@e-resik-teluk.local / password123');
  console.log('Admin: admin@e-resik-teluk.local / password123');
  console.log('Petugas 1: petugas1@e-resik-teluk.local / password123');
  console.log('Petugas 2: petugas2@e-resik-teluk.local / password123');
}

seed()
  .catch((err) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await db.$client?.end?.();
    process.exit(0);
  });
