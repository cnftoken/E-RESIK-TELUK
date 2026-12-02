import { BrandWordmark } from '@/components/branding/BrandWordmark';

export const metadata = {
  title: 'Lupa Kata Sandi',
  description: 'Informasi pemulihan akun KPP MULIA SEJATI by E-RESIK-TELUK',
  robots: 'noindex, nofollow',
};

export default function ForgotPasswordPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1>
            <BrandWordmark
              nameClassName="text-3xl font-bold text-foreground"
              byClassName="mt-1 text-xs font-medium tracking-[0.08em] text-muted-foreground"
            />
          </h1>
          <p className="mt-2 text-muted-foreground">
            Sistem Manajemen Retribusi Sampah Kelurahan Teluk
          </p>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-sm">
          <h2 className="mb-2 text-center text-xl font-semibold">Lupa Kata Sandi</h2>
          <p className="mb-6 text-center text-sm text-muted-foreground">
            Masukkan email Anda untuk menerima instruksi reset kata sandi
          </p>
          <p className="rounded-md border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            Pemulihan kata sandi melalui email belum tersedia karena layanan pengiriman email belum
            dikonfigurasi. Hubungi Ketua atau Sekretaris untuk bantuan pemulihan akun.
          </p>

        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Sudah ingat kata sandi?{' '}
          <a href="/login" className="text-primary hover:underline">
            Masuk
          </a>
        </p>
      </div>
    </main>
  );
}
