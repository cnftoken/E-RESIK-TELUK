import Link from 'next/link';
import { redirect } from 'next/navigation';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerSession } from '@/lib/auth-server';
import { KeluhanStatus, UserRole } from '@/lib/domain';
import { STATUS_LABELS } from '@/lib/domain/labels';
import { formatRupiah } from '@/lib/rupiah';
import { formatWIB } from '@/lib/wib';
import { getPortalWargaData } from '@/server/services/portal-warga';

export default async function PortalWargaPage() {
  const session = await getServerSession();
  if (!session?.user) redirect('/login');
  if (session.user.role !== UserRole.WARGA) redirect('/dashboard');

  const data = await getPortalWargaData(session.user.id);

  if (!data.customer) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Data pelanggan belum tersedia</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Hubungi administrator untuk pemeriksaan data akun pelanggan Anda.
        </CardContent>
      </Card>
    );
  }

  const customer = data.customer;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Portal Warga</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Informasi untuk {customer.nama} · {customer.nomorPelanggan}
        </p>
      </div>

      <section aria-labelledby="profile-title">
        <Card>
          <CardHeader>
            <CardTitle id="profile-title">Profil pelanggan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <p>
              <span className="font-medium">Nama:</span> {customer.nama}
            </p>
            <p>
              <span className="font-medium">Kode pelanggan:</span> {customer.nomorPelanggan}
            </p>
            <p>
              <span className="font-medium">Alamat:</span> {customer.alamat}
            </p>
            <p>
              <span className="font-medium">Wilayah:</span> {customer.wilayahNama ?? '-'} (RT{' '}
              {customer.rt} / RW {customer.rw})
            </p>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="service-title">
        <Card>
          <CardHeader>
            <CardTitle id="service-title">Status layanan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <p className="text-muted-foreground">Status</p>
              <p className="font-semibold capitalize">
                {data.customer.statusLayanan.replaceAll('_', ' ')}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Mulai layanan</p>
              <p>
                {data.customer.tanggalMulaiLayanan
                  ? formatWIB(data.customer.tanggalMulaiLayanan, 'dd MMM yyyy')
                  : 'Belum ditetapkan'}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Mulai penagihan</p>
              <p>
                {data.customer.tanggalMulaiPenagihan
                  ? formatWIB(data.customer.tanggalMulaiPenagihan, 'dd MMM yyyy')
                  : 'Belum ditetapkan'}
              </p>
            </div>
            {data.customer.statusLayanan === 'menunggu_aktivasi' ? (
              <p className="text-muted-foreground sm:col-span-3">
                Layanan Anda belum diaktifkan. Tagihan baru akan dimulai setelah pengurus
                mengonfirmasi aktivasi dan tanggal mulai penagihan.
              </p>
            ) : data.customer.statusLayanan === 'ditangguhkan' ? (
              <p className="text-muted-foreground sm:col-span-3">
                Layanan sedang ditangguhkan. Hubungi pengurus untuk informasi lebih lanjut.
              </p>
            ) : null}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="bills-title">
        <Card>
          <CardHeader>
            <CardTitle id="bills-title">Tagihan</CardTitle>
          </CardHeader>
          <CardContent>
            {data.tagihan.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada tagihan yang diterbitkan.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="py-2 pr-3">Nomor</th>
                      <th className="py-2 pr-3">Periode</th>
                      <th className="py-2 pr-3">Jumlah</th>
                      <th className="py-2 pr-3">Terbayar</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Jatuh tempo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.tagihan.map((bill) => (
                      <tr key={bill.id} className="border-b last:border-0">
                        <td className="py-2 pr-3 font-mono text-xs">{bill.nomorTagihan}</td>
                        <td className="py-2 pr-3">{bill.periode}</td>
                        <td className="py-2 pr-3">{formatRupiah(bill.nominal)}</td>
                        <td className="py-2 pr-3">{formatRupiah(bill.dibayar)}</td>
                        <td className="py-2 pr-3">{STATUS_LABELS[bill.status] ?? bill.status}</td>
                        <td className="py-2">{formatWIB(bill.jatuhTempo, 'dd MMM yyyy')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="payments-title">
        <Card>
          <CardHeader>
            <CardTitle id="payments-title">Riwayat pembayaran & kuitansi</CardTitle>
          </CardHeader>
          <CardContent>
            {data.pembayaran.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada pembayaran.</p>
            ) : (
              <ul className="divide-y">
                {data.pembayaran.map((payment) => (
                  <li
                    key={payment.id}
                    className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="text-sm">
                      <p className="font-medium">
                        {payment.nomorPembayaran} · {formatRupiah(payment.nominal)}
                      </p>
                      <p className="text-muted-foreground">
                        {formatWIB(payment.dicatatPada, 'dd MMM yyyy HH:mm')} · {payment.metode} ·{' '}
                        {STATUS_LABELS[payment.status] ?? payment.status}
                      </p>
                    </div>
                    <Link
                      className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                      href={`/api/pembayaran/${payment.id}/kuitansi`}
                      target="_blank"
                    >
                      Buka kuitansi PDF
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="schedule-title">
        <Card>
          <CardHeader>
            <CardTitle id="schedule-title">Jadwal pengangkutan</CardTitle>
          </CardHeader>
          <CardContent>
            {data.pengangkutan.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Belum ada jadwal pengangkutan yang diterbitkan untuk wilayah Anda.
              </p>
            ) : (
              <ul className="divide-y">
                {data.pengangkutan.map((schedule) => (
                  <li key={schedule.id} className="py-3 text-sm">
                    <p className="font-medium">
                      {formatWIB(schedule.tanggal, 'EEEE, dd MMMM yyyy HH:mm')}
                    </p>
                    <p className="text-muted-foreground">
                      {schedule.nomorJadwal} · {schedule.rute}
                      {schedule.catatan ? ` · ${schedule.catatan}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="activities-title">
        <Card>
          <CardHeader>
            <CardTitle id="activities-title">Kegiatan warga</CardTitle>
          </CardHeader>
          <CardContent>
            {data.penyuluhan.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada kegiatan publik mendatang.</p>
            ) : (
              <ul className="divide-y">
                {data.penyuluhan.map((activity) => (
                  <li key={activity.id} className="py-3">
                    <p className="font-medium">{activity.judul}</p>
                    <p className="text-sm text-muted-foreground">
                      {STATUS_LABELS[activity.jenis] ?? activity.jenis} ·{' '}
                      {formatWIB(activity.tanggal, 'EEEE, dd MMMM yyyy HH:mm')}
                      {activity.lokasi ? ` · ${activity.lokasi}` : ''}
                    </p>
                    {activity.deskripsi ? (
                      <p className="mt-1 text-sm whitespace-pre-wrap">{activity.deskripsi}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="announcements-title">
        <Card>
          <CardHeader>
            <CardTitle id="announcements-title">Pengumuman</CardTitle>
          </CardHeader>
          <CardContent>
            {data.pengumuman.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada pengumuman untuk Anda.</p>
            ) : (
              <ul className="space-y-4">
                {data.pengumuman.map((announcement) => (
                  <li key={announcement.id} className="border-b pb-4 last:border-0">
                    <h2 className="font-semibold">{announcement.judul}</h2>
                    <p className="mt-1 text-sm leading-6 whitespace-pre-wrap">
                      {announcement.konten}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {announcement.publishedAt
                        ? formatWIB(announcement.publishedAt, 'dd MMM yyyy')
                        : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="complaints-title">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <CardTitle id="complaints-title">Pengaduan</CardTitle>
            <Link href="/keluhan" className="text-sm font-medium text-primary hover:underline">
              Ajukan atau lihat pengaduan
            </Link>
          </CardHeader>
          <CardContent>
            {data.keluhan.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada pengaduan.</p>
            ) : (
              <ul className="divide-y">
                {data.keluhan.slice(0, 5).map((complaint) => (
                  <li key={complaint.id} className="py-3 text-sm">
                    <p className="font-medium">
                      {complaint.nomorTiket} · {complaint.judul}
                    </p>
                    <p className="text-muted-foreground">
                      {STATUS_LABELS[complaint.status] ?? complaint.status}
                      {complaint.status === KeluhanStatus.DIPROSES && complaint.catatanPenanganan
                        ? ` · ${complaint.catatanPenanganan}`
                        : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
