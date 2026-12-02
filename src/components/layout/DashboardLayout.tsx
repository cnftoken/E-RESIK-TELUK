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
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ReactNode, useState } from 'react';

import { BrandWordmark } from '@/components/branding/BrandWordmark';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Permission, UserRole, hasPermission } from '@/lib/domain';
import { cn } from '@/lib/utils';

const navigation = [
  {
    name: 'Portal Warga',
    href: '/portal',
    icon: Home,
    permission: Permission.PELANGGAN_BACA,
    wargaOnly: true,
  },
  {
    name: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
    permission: Permission.DASHBOARD_BACA,
  },
  {
    name: 'Pengguna',
    href: '/pengguna',
    icon: Users,
    permission: Permission.PENGGUNA_KELOLA,
  },
  {
    name: 'Pelanggan',
    href: '/pelanggan',
    icon: Users,
    permission: Permission.PELANGGAN_BACA,
  },
  { name: 'Tarif', href: '/tarif', icon: FileText, permission: Permission.TARIFF_USUL },
  { name: 'Wilayah', href: '/wilayah', icon: MapPin, permission: Permission.WILAYAH_KELOLA },
  { name: 'Kategori', href: '/kategori', icon: Tag, permission: Permission.WILAYAH_KELOLA },
  {
    name: 'Tagihan',
    href: '/tagihan',
    icon: CreditCard,
    permission: Permission.TAGIHAN_GENERATE,
  },
  {
    name: 'Pembayaran',
    href: '/pembayaran',
    icon: CreditCard,
    permission: Permission.PEMBAYARAN_CATAT,
  },
  {
    name: 'Tunggakan',
    href: '/tunggakan',
    icon: AlertTriangle,
    permission: Permission.TAGIHAN_GENERATE,
  },
  {
    name: 'Setoran',
    href: '/setoran',
    icon: Warehouse,
    permission: Permission.SETORAN_AJUHKAN,
  },
  { name: 'Kas', href: '/kas', icon: BookOpen, permission: Permission.KAS_TULIS },
  { name: 'Laporan', href: '/laporan', icon: FileText, permission: Permission.LAPORAN_BACA },
  {
    name: 'Keluhan',
    href: '/keluhan',
    icon: Megaphone,
    permission: Permission.KELUAHAN_PROSES,
    allowWarga: true,
  },
  {
    name: 'Pengangkutan',
    href: '/pengangkutan',
    icon: Truck,
    permission: Permission.OPERASIONAL_TULIS,
  },
  {
    name: 'Penyuluhan',
    href: '/penyuluhan',
    icon: Megaphone,
    permission: Permission.PENYULUHAN_TULIS,
  },
  {
    name: 'Pengumuman',
    href: '/pengumuman',
    icon: Bell,
    permission: Permission.PENGUMUMAN_TULIS,
  },
  { name: 'Audit', href: '/audit', icon: FileText, permission: Permission.AUDIT_BACA },
  {
    name: 'Pengaturan',
    href: '/settings',
    icon: Settings,
    permission: Permission.PENGATURAN_UBAH,
  },
];

interface DashboardLayoutProps {
  children: ReactNode;
  user: {
    name: string;
    email: string;
    role: string;
  };
}

export function DashboardLayout({ children, user }: DashboardLayoutProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const filteredNav = navigation.filter(
    (item) =>
      ('wargaOnly' in item && item.wargaOnly === true && user.role === UserRole.WARGA) ||
      (!('wargaOnly' in item) && hasPermission(user.role as UserRole, item.permission)) ||
      ('allowWarga' in item && item.allowWarga === true && user.role === UserRole.WARGA)
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed top-0 left-0 z-50 h-screen w-64 border-r bg-card transition-transform duration-200 lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
        aria-label="Navigasi utama"
      >
        <div className="flex h-full flex-col">
          {/* Logo */}
          <div className="flex h-16 items-center justify-between border-b px-4">
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <svg className="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                  />
                </svg>
              </div>
              <BrandWordmark
                nameClassName="text-sm font-bold tracking-tight text-foreground"
                byClassName="mt-0.5 text-[8px] font-medium tracking-[0.04em] text-muted-foreground"
              />
            </Link>
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(false)}
              aria-label="Tutup menu"
            >
              <X className="size-5" />
            </Button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-1 overflow-y-auto p-4" aria-label="Menu navigasi">
            {filteredNav.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  )}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon className="size-5" aria-hidden="true" />
                  {item.name}
                </Link>
              );
            })}
          </nav>

          {/* User menu */}
          <div className="border-t p-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="w-full justify-start gap-2"
                  aria-label="Menu pengguna"
                >
                  <Avatar className="size-8">
                    <AvatarImage
                      src={`https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(user.name)}`}
                      alt=""
                    />
                    <AvatarFallback>{user.name.charAt(0).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 truncate text-left">
                    <p className="truncate text-sm font-medium">{user.name}</p>
                    <p className="truncate text-xs text-muted-foreground capitalize">
                      {user.role.toLowerCase()}
                    </p>
                  </div>
                  <ChevronDown className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2 py-1 text-xs text-muted-foreground">{user.email}</div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/profile" className="w-full">
                    Profil
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => {
                    fetch('/api/auth/sign-out', { method: 'POST', credentials: 'include' });
                    window.location.href = '/login';
                  }}
                >
                  <LogOut className="mr-2 size-4" aria-hidden="true" />
                  Keluar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top header */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60 lg:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setSidebarOpen(true)}
            aria-label="Buka menu"
            aria-expanded={sidebarOpen}
            aria-controls="sidebar"
          >
            <Menu className="size-6" />
          </Button>

          <div className="flex-1" />

          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-muted-foreground lg:block">
              {user.name} &middot; <span className="capitalize">{user.role.toLowerCase()}</span>
            </span>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 lg:p-6" id="main-content" role="main">
          {children}
        </main>
      </div>
    </div>
  );
}
