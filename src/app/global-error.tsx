'use client';

export default function GlobalError({ _error }: { _error: Error & { digest?: string } }) {
  return (
    <html lang="id">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem' }}>
        <h1>Terjadi kesalahan</h1>
        <p>Maaf, terjadi kesalahan yang tidak terduga. Silakan coba lagi.</p>
        <a href="/dashboard">Kembali ke beranda</a>
      </body>
    </html>
  );
}
