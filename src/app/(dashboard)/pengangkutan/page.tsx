import { redirect } from 'next/navigation';

import { PhotoDocumentation } from '@/components/operasional/PhotoDocumentation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerSession } from '@/lib/auth-server';
import { Permission, PengangkutanStatus, UserRole } from '@/lib/domain';
import { STATUS_LABELS } from '@/lib/domain/labels';
import { formatWIB } from '@/lib/wib';
import { userHasPermission } from '@/server/auth/access';
import { getOperasionalData } from '@/server/services/operasional';

import {
  AssetActiveForm,
  FieldStaffForm,
  FieldStaffRegionForm,
  IssueForm,
  IssueStatusForm,
  PublishScheduleForm,
  RealizationForm,
  RouteForm,
  RouteRegionForm,
  ScheduleForm,
  VehicleForm,
  VehicleRegionForm,
} from './OperationalForms';

export default async function PengangkutanPage() {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.OPERASIONAL_TULIS)) {
    redirect('/dashboard');
  }
  if (session.user.role === UserRole.SEKSI_OPERASIONAL && !session.user.wilayahId) {
    redirect('/dashboard');
  }
  const data = await getOperasionalData(
    session.user.role === UserRole.SEKSI_OPERASIONAL
      ? (session.user.wilayahId ?? undefined)
      : undefined
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Operasional pengangkutan</h1>
        <p className="text-sm text-muted-foreground">
          Kelola aset, buat jadwal secara manual, catat realisasi, dan tindak lanjuti kendala.
        </p>
      </header>

      <div className="grid gap-4 xl:grid-cols-3">
        <RouteForm wilayah={data.wilayahList} />
        <VehicleForm wilayah={data.wilayahList} />
        <FieldStaffForm wilayah={data.wilayahList} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Rute</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.routes.map((route) => (
              <div key={route.id} className="flex items-center justify-between gap-3 text-sm">
                <div>
                  <span>
                    {route.kode} · {route.nama} · {route.aktif ? 'Aktif' : 'Nonaktif'}
                  </span>
                  {!route.wilayahId ? (
                    <p className="text-xs text-amber-700">Wilayah rute belum ditetapkan.</p>
                  ) : null}
                  {session.user.role === UserRole.KETUA ? (
                    <RouteRegionForm
                      id={route.id}
                      wilayahId={route.wilayahId}
                      wilayah={data.wilayahList}
                    />
                  ) : null}
                </div>
                <AssetActiveForm kind="rute" id={route.id} aktif={route.aktif} />
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Kendaraan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.vehicles.map((vehicle) => (
              <div key={vehicle.id} className="flex items-center justify-between gap-3 text-sm">
                <div>
                  <span>
                    {vehicle.nomorPolisi} · {vehicle.jenis} · {vehicle.aktif ? 'Aktif' : 'Nonaktif'}
                  </span>
                  {!vehicle.wilayahId ? (
                    <p className="text-xs text-amber-700">
                      Wilayah belum ditetapkan; kendaraan belum dapat dijadwalkan.
                    </p>
                  ) : null}
                  {session.user.role === UserRole.KETUA ? (
                    <VehicleRegionForm
                        id={vehicle.id}
                        wilayahId={vehicle.wilayahId}
                        wilayah={data.wilayahList}
                      />
                  ) : null}
                </div>
                <AssetActiveForm kind="kendaraan" id={vehicle.id} aktif={vehicle.aktif} />
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Petugas lapangan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.fieldStaff.map((staff) => (
              <div key={staff.id} className="flex items-center justify-between gap-3 text-sm">
                <div>
                  <span>
                    {staff.nama} · {staff.aktif ? 'Aktif' : 'Nonaktif'}
                  </span>
                  {!staff.wilayahId ? (
                    <p className="text-xs text-amber-700">Wilayah petugas belum ditetapkan.</p>
                  ) : null}
                  {session.user.role === UserRole.KETUA ? (
                    <FieldStaffRegionForm
                      id={staff.id}
                      wilayahId={staff.wilayahId}
                      wilayah={data.wilayahList}
                    />
                  ) : null}
                </div>
                <AssetActiveForm kind="petugas_lapangan" id={staff.id} aktif={staff.aktif} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <ScheduleForm
        wilayah={data.wilayahList}
        routes={data.routes.filter((route) => route.aktif)}
        vehicles={data.vehicles.filter((vehicle) => vehicle.aktif)}
        staff={data.fieldStaff.filter((staff) => staff.aktif)}
      />

      <Card>
        <CardHeader>
          <CardTitle>Jadwal pengangkutan</CardTitle>
        </CardHeader>
        <CardContent>
          {data.schedules.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada jadwal.</p>
          ) : (
            <div className="space-y-4">
              {data.schedules.map((schedule) => (
                <article key={schedule.id} className="space-y-3 border-b pb-4 last:border-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-semibold">
                        {schedule.nomorJadwal} · {schedule.wilayah ?? 'Wilayah belum ditentukan'}
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        {formatWIB(schedule.tanggal, 'EEEE, dd MMM yyyy HH:mm')} ·{' '}
                        {schedule.rute ?? 'Rute lama'} ·{' '}
                        {schedule.kendaraan ?? 'Kendaraan belum ditentukan'}
                        {schedule.frekuensi ? ` · ${schedule.frekuensi}` : ''}
                      </p>
                      {schedule.petugasLapanganIds.length ? (
                        <p className="text-sm text-muted-foreground">
                          Petugas:{' '}
                          {schedule.petugasLapanganIds
                            .map(
                              (id) =>
                                data.fieldStaff.find((staff) => staff.id === id)?.nama ??
                                'Petugas tidak ditemukan'
                            )
                            .join(', ')}
                        </p>
                      ) : null}
                      <p className="text-sm">
                        Jadwal: {STATUS_LABELS[schedule.status] ?? schedule.status}
                        {schedule.realisasiStatus
                          ? ` · Realisasi: ${schedule.realisasiStatus}`
                          : ''}
                        {schedule.alasanBatal ? ` · Alasan batal: ${schedule.alasanBatal}` : ''}
                      </p>
                    </div>
                    {schedule.status === PengangkutanStatus.DRAFT ? (
                      <PublishScheduleForm id={schedule.id} />
                    ) : null}
                  </div>
                  {schedule.status !== PengangkutanStatus.DRAFT &&
                  schedule.status !== PengangkutanStatus.DIBATALKAN ? (
                    <RealizationForm id={schedule.id} />
                  ) : null}
                  {schedule.realisasiStatus ? (
                    <PhotoDocumentation
                      kind="pengangkutan"
                      id={schedule.id}
                      files={schedule.dokumentasi}
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Dokumentasi foto dapat diunggah setelah realisasi dicatat.
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <IssueForm wilayah={data.wilayahList} schedules={data.schedules} />

      <Card>
        <CardHeader>
          <CardTitle>Kendala terbuka dan ditangani</CardTitle>
        </CardHeader>
        <CardContent>
          {data.issues.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Tidak ada kendala yang memerlukan tindak lanjut.
            </p>
          ) : (
            <div className="space-y-4">
              {data.issues.map((issue) => (
                <article key={issue.id} className="space-y-2 border-b pb-4 last:border-0">
                  <h2 className="font-semibold">
                    {issue.judul} · {issue.wilayah}
                  </h2>
                  <p className="text-sm whitespace-pre-wrap">{issue.deskripsi}</p>
                  <p className="text-xs text-muted-foreground">
                    {issue.nomorJadwal ? `Jadwal ${issue.nomorJadwal} · ` : ''}
                    {formatWIB(issue.createdAt, 'dd MMM yyyy HH:mm')} ·{' '}
                    {STATUS_LABELS[issue.status] ?? issue.status}
                  </p>
                  <IssueStatusForm id={issue.id} status={issue.status} />
                </article>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
