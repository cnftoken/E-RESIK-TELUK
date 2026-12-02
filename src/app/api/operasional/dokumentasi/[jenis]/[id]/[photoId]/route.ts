import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getServerSession } from '@/lib/auth-server';
import { Permission } from '@/lib/domain';
import { getStorage } from '@/lib/storage';
import { userHasPermission } from '@/server/auth/access';
import { getStoredDocumentation } from '@/server/services/operasional-dokumentasi';

export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ jenis: string; id: string; photoId: string }> }
) {
  const session = await getServerSession();
  if (!session?.user) {
    return NextResponse.json({ error: 'Silakan masuk untuk melihat dokumentasi' }, { status: 401 });
  }

  const { jenis, id, photoId } = await context.params;
  const parsedJenis = z.enum(['pengangkutan', 'penyuluhan']).safeParse(jenis);
  if (
    !parsedJenis.success ||
    !z.string().uuid().safeParse(id).success ||
    !z.string().uuid().safeParse(photoId).success
  ) {
    return NextResponse.json({ error: 'Referensi dokumentasi tidak valid' }, { status: 400 });
  }
  const permission =
    parsedJenis.data === 'pengangkutan'
      ? Permission.OPERASIONAL_TULIS
      : Permission.PENYULUHAN_TULIS;
  if (!userHasPermission(session.user, permission)) {
    return NextResponse.json({ error: 'Tidak berhak melihat dokumentasi' }, { status: 403 });
  }

  const wilayahId =
    parsedJenis.data === 'pengangkutan' && session.user.role === 'seksi_operasional'
      ? (session.user.wilayahId ?? undefined)
      : undefined;
  if (
    parsedJenis.data === 'pengangkutan' &&
    session.user.role === 'seksi_operasional' &&
    !wilayahId
  ) {
    return NextResponse.json(
      { error: 'Wilayah belum ditetapkan untuk akun petugas ini' },
      { status: 403 }
    );
  }
  const attachment = await getStoredDocumentation(parsedJenis.data, id, photoId, wilayahId);
  if (!attachment) {
    return NextResponse.json({ error: 'Dokumentasi tidak ditemukan' }, { status: 404 });
  }
  const stream = await (await getStorage()).get(attachment.lokasi);
  if (!stream) {
    return NextResponse.json({ error: 'Berkas dokumentasi tidak ditemukan' }, { status: 404 });
  }

  return new NextResponse(stream, {
    headers: {
      'Content-Type': attachment.tipeKonten,
      'Content-Disposition': `inline; filename="${attachment.namaBerkas}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
