import { db } from '@/db';
import { wilayah } from '@/db/schema';

export async function getWilayahScopeIds(rootWilayahId: string): Promise<string[]> {
  const rows = await db.select({ id: wilayah.id, parentId: wilayah.parentId }).from(wilayah);
  const childrenByParent = new Map<string, string[]>();
  for (const row of rows) {
    if (!row.parentId) continue;
    const children = childrenByParent.get(row.parentId) ?? [];
    children.push(row.id);
    childrenByParent.set(row.parentId, children);
  }

  const result: string[] = [];
  const pending = [rootWilayahId];
  const visited = new Set<string>();
  while (pending.length > 0) {
    const current = pending.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);
    result.push(current);
    pending.push(...(childrenByParent.get(current) ?? []));
  }
  return result;
}
