import Link from 'next/link';

import { cn } from '@/lib/utils';

import type { ReactNode } from 'react';

interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  className?: string;
}

interface ServerDataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    getPageHref: (page: number) => string;
  };
  emptyMessage?: string;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  pagination,
  emptyMessage = 'Tidak ada data',
  className,
}: ServerDataTableProps<T>) {
  const firstItem = pagination
    ? pagination.total === 0
      ? 0
      : (pagination.page - 1) * pagination.pageSize + 1
    : 0;
  const lastItem = pagination
    ? Math.min(pagination.page * pagination.pageSize, pagination.total)
    : 0;

  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className="w-full caption-bottom text-[13px] text-slate-700">
        <thead className="[&_tr]:border-b [&_tr]:border-slate-100">
          <tr className="border-b border-slate-100 bg-slate-50/70 transition-colors">
            {columns.map((column) => (
              <th
                key={column.key}
                className={cn(
                  'h-11 px-4 text-left align-middle text-[10px] font-semibold tracking-[0.09em] text-slate-400 uppercase',
                  column.className
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_tr:last-child]:border-0">
          {data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="h-28 px-4 text-center text-[13px] text-slate-400"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row) => (
              <tr
                key={keyExtractor(row)}
                className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted"
              >
                {columns.map((column) => (
                  <td key={column.key} className={cn('px-4 py-3.5 align-middle', column.className)}>
                    {column.render ? column.render(row) : String(row[column.key as keyof T] ?? '')}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>

      {pagination && (
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/40 px-4 py-3">
          <p className="text-xs text-slate-400">
            Menampilkan {firstItem} sampai {lastItem} dari {pagination.total} data
          </p>
          <div className="flex items-center gap-2">
            <Link
              href={pagination.getPageHref(pagination.page - 1)}
              aria-label="Halaman sebelumnya"
              aria-disabled={pagination.page === 1}
              tabIndex={pagination.page === 1 ? -1 : 0}
              className={cn(
                'inline-flex size-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50',
                pagination.page === 1 && 'pointer-events-none opacity-50'
              )}
            >
              <span aria-hidden="true">‹</span>
            </Link>
            <Link
              href={pagination.getPageHref(pagination.page + 1)}
              aria-label="Halaman berikutnya"
              aria-disabled={pagination.page * pagination.pageSize >= pagination.total}
              tabIndex={pagination.page * pagination.pageSize >= pagination.total ? -1 : 0}
              className={cn(
                'btn btn-sm btn-outline',
                pagination.page * pagination.pageSize >= pagination.total &&
                  'pointer-events-none opacity-50'
              )}
            >
              <span aria-hidden="true">›</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
