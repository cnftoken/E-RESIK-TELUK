import { Inter } from 'next/font/google';

import type { Metadata, Viewport } from 'next';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'E-RESIK-TELUK | Sistem Manajemen Retribusi Sampah',
    template: '%s | E-RESIK-TELUK',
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
    siteName: 'E-RESIK-TELUK',
    title: 'E-RESIK-TELUK | Sistem Manajemen Retribusi Sampah',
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
    <html lang="id" className={`${inter.variable} antialiased`}>
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.json" />
      </head>
      <body className="min-h-screen bg-background font-sans">{children}</body>
    </html>
  );
}
