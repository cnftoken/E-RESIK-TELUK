import { redirect } from 'next/navigation';

import { PhotoDocumentation } from '@/components/operasional/PhotoDocumentation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getServerSession } from '@/lib/auth-server';
import { Permission } from '@/lib/domain';
import { STATUS_LABELS } from '@/lib/domain/labels';
import { formatWIB } from '@/lib/wib';
import { userHasPermission } from '@/server/auth/access';
import { getPenyuluhanData } from '@/server/services/operasional';

import {
  ActivityForm,
  ActivityStatusForm,
  AttendanceForm,
  ParticipantForm,
} from './PenyuluhanForms';

export default async function PenyuluhanPage() {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.PENYULUHAN_TULIS)) {
    redirect('/dashboard');
  }
  const data = await getPenyuluhanData();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Penyuluhan dan kesehatan</h1>
        <p className="text-sm text-muted-foreground">
          Buat kegiatan, catat peserta pelanggan maupun non-pelanggan, dan tandai kehadiran.
        </p>
      </header>

      <ActivityForm responsibleUsers={data.responsibleUsers} />

      <Card>
        <CardHeader>
          <CardTitle>Daftar kegiatan</CardTitle>
        </CardHeader>
        <CardContent>
          {data.activityList.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada kegiatan.</p>
          ) : (
            <div className="space-y-6">
              {data.activityList.map((activity) => {
                const participants = data.participants.filter(
                  (participant) => participant.kegiatanId === activity.id
                );
                return (
                  <article key={activity.id} className="space-y-3 border-b pb-5 last:border-0">
                    <div className="space-y-1">
                      <h2 className="font-semibold">
                        {activity.nomorKegiatan} · {activity.judul}
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        {STATUS_LABELS[activity.jenis] ?? activity.jenis} ·{' '}
                        {formatWIB(activity.tanggal, 'EEEE, dd MMM yyyy HH:mm')}
                        {activity.lokasi ? ` · ${activity.lokasi}` : ''}
                      </p>
                      <p className="text-sm">
                        Penanggung jawab: {activity.penanggungJawab ?? 'Belum ditentukan'} · Status:{' '}
                        {activity.status === 'draft'
                          ? 'Rencana'
                          : (STATUS_LABELS[activity.status] ?? activity.status)}{' '}
                        · {activity.pesertaCount} peserta ·{' '}
                        {activity.isPublic ? 'Tampil di portal warga' : 'Internal'}
                      </p>
                      {activity.deskripsi ? (
                        <p className="text-sm whitespace-pre-wrap">{activity.deskripsi}</p>
                      ) : null}
                    </div>

                    <ActivityStatusForm id={activity.id} status={activity.status} />
                    <PhotoDocumentation
                      kind="penyuluhan"
                      id={activity.id}
                      files={activity.dokumentasi}
                    />

                    <div className="space-y-2">
                      <h3 className="text-sm font-medium">Peserta</h3>
                      {participants.length ? (
                        <ul className="space-y-2">
                          {participants.map((participant) => (
                            <li
                              key={participant.id}
                              className="flex flex-wrap items-center justify-between gap-2 text-sm"
                            >
                              <span>{participant.nama}</span>
                              <AttendanceForm id={participant.id} hadir={participant.hadir} />
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-muted-foreground">Belum ada peserta.</p>
                      )}
                    </div>

                    <ParticipantForm kegiatanId={activity.id} customers={data.customers} />
                  </article>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
