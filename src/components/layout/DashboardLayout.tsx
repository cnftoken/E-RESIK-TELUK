'use client';

import {
  LayoutDashboard,
  Home,
  Users,
  FileText,
  CreditCard,
  AlertTriangle,
  Warehouse,
  BookOpen,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Truck,
  Megaphone,
  Bell,
  MapPin,
  Tag,
  Wallet,
  ClipboardCheck,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useState } from 'react';

import { BrandWordmark } from '@/components/branding/BrandWordmark';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Permission, UserRole, hasAnyPermission } from '@/lib/domain';
import { cn } from '@/lib/utils';

const navigation = [
  {
    section: 'Utama',
    name: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
    permission: Permission.DASHBOARD_BACA,
  },
  {
    section: 'Utama',
    name: 'Portal Warga',
    href: '/portal',
    icon: Home,
    permission: Permission.PELANGGAN_BACA,
    wargaOnly: true,
  },
  {
    section: 'Data & Administrasi',
    name: 'Pengguna',
    href: '/pengguna',
    icon: Users,
    permission: Permission.PENGGUNA_KELOLA,
  },
  {
    section: 'Data & Administrasi',
    name: 'Pelanggan',
    href: '/pelanggan',
    icon: Users,
    permission: Permission.PELANGGAN_BACA,
    hideWarga: true,
  },
  {
    section: 'Data & Administrasi',
    name: 'Wilayah',
    href: '/wilayah',
    icon: MapPin,
    permission: Permission.DASHBOARD_BACA,
  },
  {
    section: 'Data & Administrasi',
    name: 'Kategori',
    href: '/kategori',
    icon: Tag,
    permission: Permission.DASHBOARD_BACA,
  },
  {
    section: 'Keuangan',
    name: 'Tarif',
    href: '/tarif',
    icon: FileText,
    permission: Permission.TARIFF_BACA,
  },
  {
    section: 'Keuangan',
    name: 'Tagihan',
    href: '/tagihan',
    icon: CreditCard,
    permission: [
      Permission.TAGIHAN_BACA,
      Permission.TAGIHAN_GENERATE,
      Permission.TAGIHAN_TERBITKAN,
      Permission.TAGIHAN_AJUKAN_BATAL,
      Permission.TAGIHAN_SETUJUI_BATAL,
    ],
  },
  {
    section: 'Keuangan',
    name: 'Pembayaran',
    href: '/pembayaran',
    icon: CreditCard,
    permission: [
      Permission.PEMBAYARAN_BACA,
      Permission.PEMBAYARAN_CATAT,
      Permission.PEMBAYARAN_AJUKAN_BATAL,
      Permission.PEMBAYARAN_SETUJUI_BATAL,
    ],
  },
  {
    section: 'Keuangan',
    name: 'Tunggakan',
    href: '/tunggakan',
    icon: AlertTriangle,
    permission: Permission.TUNGGAKAN_BACA,
  },
  {
    section: 'Keuangan',
    name: 'Setoran',
    href: '/setoran',
    icon: Warehouse,
    permission: [
      Permission.SETORAN_BACA,
      Permission.SETORAN_AJUHKAN,
      Permission.SETORAN_VERIFIKASI,
    ],
  },
  {
    section: 'Keuangan',
    name: 'Kas',
    href: '/kas',
    icon: BookOpen,
    permission: [Permission.KAS_BACA, Permission.KAS_TULIS],
  },
  {
    section: 'Keuangan',
    name: 'Persetujuan',
    href: '/persetujuan',
    icon: ClipboardCheck,
    permission: Permission.PERSETUJUAN_BACA,
  },
  {
    section: 'Keuangan',
    name: 'Keuangan',
    href: '/keuangan',
    icon: Wallet,
    permission: [Permission.KEUANGAN_BACA, Permission.KEUANGAN_DETAIL_BACA],
  },
  {
    section: 'Operasional',
    name: 'Keluhan',
    href: '/keluhan',
    icon: Megaphone,
    permission: [
      Permission.KELUAHAN_PROSES,
      Permission.KELUHAN_UMUM_PROSES,
      Permission.KELUHAN_IURAN_PROSES,
      Permission.KELUHAN_OPERASIONAL_PROSES,
    ],
    allowWarga: true,
  },
  {
    section: 'Operasional',
    name: 'Pengangkutan',
    href: '/pengangkutan',
    icon: Truck,
    permission: Permission.OPERASIONAL_TULIS,
  },
  {
    section: 'Operasional',
    name: 'Penyuluhan',
    href: '/penyuluhan',
    icon: Megaphone,
    permission: Permission.PENYULUHAN_TULIS,
  },
  {
    section: 'Operasional',
    name: 'Pengumuman',
    href: '/pengumuman',
    icon: Bell,
    permission: Permission.PENGUMUMAN_TULIS,
  },
  {
    section: 'Sistem',
    name: 'Laporan',
    href: '/laporan',
    icon: FileText,
    permission: Permission.LAPORAN_BACA,
  },
  {
    section: 'Sistem',
    name: 'Audit',
    href: '/audit',
    icon: FileText,
    permission: Permission.AUDIT_BACA,
  },
  {
    section: 'Sistem',
    name: 'Pengaturan',
    href: '/settings',
    icon: Settings,
    permission: [
      Permission.PENGATURAN_UBAH,
      Permission.PENGATURAN_ADMIN_UBAH,
      Permission.PENGATURAN_KEUANGAN_UBAH,
    ],
  },
];

interface DashboardLayoutProps {
  children: ReactNode;
  user: { name: string; email: string; role: string };
}

export function DashboardLayout({ children, user }: DashboardLayoutProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const filteredNav = navigation.filter(
    (item) =>
      !('hideWarga' in item && item.hideWarga && user.role === UserRole.WARGA) &&
      (('wargaOnly' in item && item.wargaOnly && user.role === UserRole.WARGA) ||
        (!('wargaOnly' in item) &&
          hasAnyPermission(
            user.role as UserRole,
            Array.isArray(item.permission) ? item.permission : [item.permission]
          )) ||
        ('allowWarga' in item && item.allowWarga && user.role === UserRole.WARGA))
  );
  const sections = [...new Set(filteredNav.map((item) => item.section))];

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-slate-900">
      {sidebarOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-slate-950/25 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Tutup navigasi"
        />
      )}

      <aside
        id="dashboard-sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[276px] flex-col border-r border-slate-200/80 bg-white/95 shadow-[12px_0_48px_-32px_rgba(15,23,42,0.2)] backdrop-blur-2xl transition-transform duration-300 ease-out lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
        aria-label="Navigasi utama"
      >
        <div className="flex h-[76px] shrink-0 items-center justify-between border-b border-slate-100 px-5">
          <Link
            href={user.role === UserRole.WARGA ? '/portal' : '/dashboard'}
            className="flex min-w-0 items-center gap-3"
            onClick={() => setSidebarOpen(false)}
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-emerald-700 text-white shadow-sm shadow-emerald-900/15">
              <LeafMark />
            </span>
            <BrandWordmark
              nameClassName="text-[14px] font-semibold tracking-[-0.035em] text-slate-950"
              byClassName="mt-0.5 text-[8px] font-medium tracking-[0.09em] text-slate-400"
            />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="size-9 rounded-full text-slate-500 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu"
          >
            <X className="size-4" />
          </Button>
        </div>

        <nav
          className="scrollbar-hide flex-1 space-y-6 overflow-y-auto px-3 py-5"
          aria-label="Menu navigasi"
        >
          {sections.map((section) => (
            <section key={section} aria-label={section}>
              <p className="mb-2 px-3 text-[10px] font-semibold tracking-[0.14em] text-slate-400 uppercase">
                {section}
              </p>
              <div className="space-y-1">
                {filteredNav
                  .filter((item) => item.section === section)
                  .map((item) => {
                    const active = pathname === item.href || pathname.startsWith(item.href + '/');
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.name}
                        href={item.href}
                        onClick={() => setSidebarOpen(false)}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'group flex min-h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition-all duration-150',
                          active
                            ? 'bg-emerald-50 text-emerald-800 shadow-[inset_0_0_0_1px_rgba(16,185,129,0.10)]'
                            : 'text-slate-500 hover:bg-slate-50 hover:text-slate-950'
                        )}
                      >
                        <Icon
                          className={cn(
                            'size-[17px] shrink-0 transition-colors',
                            active
                              ? 'text-emerald-700'
                              : 'text-slate-400 group-hover:text-slate-600'
                          )}
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                        <span>{item.name}</span>
                        {active && (
                          <span className="ml-auto size-1.5 rounded-full bg-emerald-600" />
                        )}
                      </Link>
                    );
                  })}
              </div>
            </section>
          ))}
        </nav>

        <div className="shrink-0 border-t border-slate-100 p-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="h-auto w-full justify-start gap-3 rounded-xl p-3 text-left hover:bg-slate-50"
              >
                <Avatar className="size-9 rounded-full bg-emerald-100 text-emerald-800">
                  <AvatarFallback className="rounded-full bg-emerald-100 text-xs font-semibold text-emerald-800">
                    {user.name.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-slate-800">
                    {user.name}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] font-medium text-slate-400">
                    {user.role.replaceAll('_', ' ')}
                  </span>
                </span>
                <ChevronDown className="size-4 text-slate-400" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              side="top"
              className="mb-2 w-60 rounded-2xl border-slate-200 p-2 shadow-xl"
            >
              <p className="truncate p-2 text-xs text-slate-500">{user.email}</p>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild className="rounded-lg">
                <Link href="/profile" className="w-full">
                  Profil
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="rounded-lg text-red-600 focus:text-red-600"
                onClick={async () => {
                  await fetch('/api/auth/sign-out', { method: 'POST', credentials: 'include' });
                  window.location.href = '/login';
                }}
              >
                <LogOut className="mr-2 size-4" aria-hidden="true" /> Keluar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-[276px]">
        <header className="sticky top-0 z-30 flex h-[76px] items-center gap-4 border-b border-slate-200/70 bg-white/80 px-4 backdrop-blur-2xl sm:px-7 lg:px-9">
          <Button
            variant="ghost"
            size="icon"
            className="size-10 rounded-full text-slate-600 hover:bg-slate-100 lg:hidden"
            onClick={() => setSidebarOpen(true)}
            aria-label="Buka menu"
            aria-expanded={sidebarOpen}
            aria-controls="dashboard-sidebar"
          >
            <Menu className="size-5" />
          </Button>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold tracking-[0.15em] text-slate-400 uppercase">
              KPP Mulia Sejati
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold tracking-[-0.02em] text-slate-800">
              {navigation.find(
                (item) => pathname === item.href || pathname.startsWith(item.href + '/')
              )?.name ?? 'Ruang kerja'}
            </p>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-slate-200/80 bg-white px-3.5 py-2 sm:flex">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            <span className="text-[11px] font-medium text-slate-500">Sistem aktif</span>
          </div>
          <div className="hidden h-8 w-px bg-slate-200 sm:block" />
          <div className="hidden text-right sm:block">
            <p className="text-xs font-semibold text-slate-700">{user.name}</p>
            <p className="mt-0.5 text-[10px] text-slate-400">{user.role.replaceAll('_', ' ')}</p>
          </div>
          <Avatar className="size-9 bg-emerald-100 text-emerald-800 sm:hidden">
            <AvatarFallback className="bg-emerald-100 text-xs font-semibold text-emerald-800">
              {user.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </header>

        <main
          className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:px-9 lg:py-8"
          id="main-content"
          role="main"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

function LeafMark() {
  return (
    <svg
      className="size-[21px]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20.5 3.5C12 3.5 5 6.2 5 13.2c0 3.3 2.3 5.3 5.3 5.3 6.9 0 9.5-7.1 10.2-15Z" />
      <path d="M3.5 21c2.5-5.2 6.1-8.5 11-11" />
    </svg>
  );
}
