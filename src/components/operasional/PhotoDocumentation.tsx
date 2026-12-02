'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { StoredDocumentation } from '@/lib/domain';
import {
  uploadEducationDocumentationAction,
  uploadTransportDocumentationAction,
  type OperationalActionState,
} from '@/server/actions/operasional';

const initialState: OperationalActionState = {};

function Feedback({ state }: { state: OperationalActionState }) {
  if (state.error) {
    return (
      <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
        {state.error}
      </p>
    );
  }
  if (state.success) {
    return (
      <p className="rounded-md bg-green-100 px-3 py-2 text-sm text-green-900">{state.success}</p>
    );
  }
  return null;
}

export function PhotoDocumentation({
  kind,
  id,
  files,
}: {
  kind: 'pengangkutan' | 'penyuluhan';
  id: string;
  files: StoredDocumentation[];
}) {
  const uploadAction =
    kind === 'pengangkutan'
      ? uploadTransportDocumentationAction
      : uploadEducationDocumentationAction;
  const [state, action, pending] = useActionState(uploadAction, initialState);
  return (
    <div className="space-y-2">
      {files.length ? (
        <ul className="flex flex-wrap gap-3">
          {files.map((file) => (
            <li key={file.id}>
              <a
                href={`/api/operasional/dokumentasi/${kind}/${id}/${file.id}`}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-primary underline"
              >
                {file.namaBerkas}
              </a>
              <span className="ml-1 text-xs text-muted-foreground">
                ({Math.ceil(file.ukuranByte / 1024)} KB)
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Belum ada foto dokumentasi.</p>
      )}
      {files.length < 5 ? (
        <form action={action} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={id} />
          <Input
            type="file"
            name="photos"
            accept="image/jpeg,image/png,image/webp"
            required
            aria-label="Pilih foto dokumentasi"
            className="max-w-md"
          />
          <Button type="submit" disabled={pending} variant="outline" size="sm">
            {pending ? 'Mengunggah...' : 'Unggah foto (maks. 5 MB/foto)'}
          </Button>
          <Feedback state={state} />
        </form>
      ) : (
        <p className="text-xs text-muted-foreground">
          Batas 5 foto per kegiatan/jadwal sudah tercapai.
        </p>
      )}
    </div>
  );
}
