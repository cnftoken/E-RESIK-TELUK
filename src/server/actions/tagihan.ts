'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { getServerSession } from '@/lib/auth-server';
import { Permission } from '@/lib/domain';
import { userHasPermission } from '@/server/auth/access';
import { generateTagihanForPeriod } from '@/server/services/tagihan';

const generateTagihanSchema = z.object({
  periode: z.string().regex(/^\d{4}-\d{2}$/),
  jatuhTempo: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/),
  wilayahId: z.string().uuid().optional().nullable(),
  kategoriId: z.string().uuid().optional().nullable(),
});

export async function generateTagihan(formData: FormData) {
  const session = await getServerSession();
  if (!session?.user || !userHasPermission(session.user, Permission.TAGIHAN_GENERATE)) {
    return { error: 'Tidak berhak mengakses' };
  }

  const parsed = generateTagihanSchema.safeParse({
    periode: formData.get('periode'),
    jatuhTempo: formData.get('jatuhTempo'),
    wilayahId: formData.get('wilayahId') || null,
    kategoriId: formData.get('kategoriId') || null,
  });

  if (!parsed.success) {
    return { error: 'Data tidak valid', details: parsed.error.flatten().fieldErrors };
  }

  const { periode, jatuhTempo, wilayahId, kategoriId } = parsed.data;

  try {
    const result = await generateTagihanForPeriod({
      periode,
      jatuhTempo,
      wilayahId,
      kategoriId,
      actorId: session.user.id,
    });

    revalidatePath('/tagihan');
    revalidatePath('/dashboard');

    if ('error' in result) {
      return { error: result.message };
    }

    return { success: result.message };
  } catch {
    return { error: 'Gagal generate tagihan' };
  }
}
