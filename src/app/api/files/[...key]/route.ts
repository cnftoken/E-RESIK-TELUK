import { getServerSession } from '@/lib/auth-server';
import { readLocalFile } from '@/lib/storage/local';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string[] }> }
) {
  const session = await getServerSession();
  if (!session?.user) {
    return new Response('Tidak diizinkan', { status: 401 });
  }

  const { key } = await params;
  const data = await readLocalFile(key.join('/'));
  if (!data) {
    return new Response('Tidak ditemukan', { status: 404 });
  }

  return new Response(Uint8Array.from(data).buffer, {
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}