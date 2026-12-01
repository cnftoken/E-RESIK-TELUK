import { db } from '@/db';
import { UserRole } from '@/lib/domain';

import { createAuth } from './create-auth';

export const auth = createAuth(db);

export type Session = typeof auth.$Infer.Session;

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  nikEncrypted?: string | null;
  nikIv?: string | null;
  nikAuthTag?: string | null;
  nikKeyVersion?: number | null;
  phone?: string | null;
  address?: string | null;
  rt?: string | null;
  rw?: string | null;
  wilayahId?: string | null;
  isActive: boolean;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}
