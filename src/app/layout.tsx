import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'KPP MULIA SEJATI by E-RESIK-TELUK | Sistem Manajemen Retribusi Sampah',
    template: '%s | KPP MULIA SEJATI by E-RESIK-TELUK',
  },
  description:
    'Sistem Manajemen Retribusi Sampah Kelurahan Teluk - Digitalisasi administrasi retribusi sampah',
  keywords: ['retribusi sampah', 'kelurahan teluk', 'pembayaran', 'tagihan', 'administrasi'],
  authors: [{ name: 'Kelurahan Teluk' }],
  creator: 'Kelurahan Teluk',
  publisher: 'Kelurahan Teluk',
  robots: 'noindex, nofollow',
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: 'KPP MULIA SEJATI by E-RESIK-TELUK',
    title: 'KPP MULIA SEJATI by E-RESIK-TELUK | Sistem Manajemen Retribusi Sampah',
    description: 'Sistem Manajemen Retribusi Sampah Kelurahan Teluk',
  },
};

export const viewport: Viewport = {
  themeColor: '#16a34a',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className="antialiased">
      <body className="min-h-screen bg-background font-sans">{children}</body>
    </html>
  );
}
