import Link from 'next/link';
import { redirect } from 'next/navigation';

import { BrandWordmark } from '@/components/branding/BrandWordmark';
import { getServerSession } from '@/lib/auth-server';
import { UserRole } from '@/lib/domain';
import { isInitialAdminSetupAvailable } from '@/server/services/initial-admin-setup';

import type { Metadata } from 'next';

const portalLoginHref = '/login?callbackUrl=%2Fportal';

export const metadata: Metadata = {
  title: {
    absolute: 'Portal Layanan Warga | KPP MULIA SEJATI by E-RESIK-TELUK',
  },
  description:
    'Akses layanan persampahan, informasi tagihan dan pembayaran, serta pengaduan untuk warga Kelurahan Teluk.',
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: 'KPP MULIA SEJATI by E-RESIK-TELUK | Portal Layanan Warga Kelurahan Teluk',
    description:
      'Akses layanan persampahan, informasi tagihan dan pembayaran, serta pengaduan untuk warga Kelurahan Teluk.',
  },
};

export default async function HomePage() {
  const session = await getServerSession();

  if (session?.user) {
    redirect(session.user.role === UserRole.WARGA ? '/portal' : '/dashboard');
  }

  const initialAdminSetupAvailable = await isInitialAdminSetupAvailable();

  return (
    <main className="min-h-screen overflow-hidden bg-white text-slate-950">
      <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/80 backdrop-blur-2xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            className="group flex items-center gap-3"
            aria-label="KPP MULIA SEJATI by E-RESIK-TELUK beranda"
          >
            <span className="flex size-10 items-center justify-center rounded-[14px] bg-emerald-700 text-white shadow-sm shadow-emerald-900/15 transition-transform group-hover:scale-[1.03]">
              <LeafIcon />
            </span>
            <BrandWordmark
              nameClassName="text-[15px] font-semibold tracking-[-0.03em] text-slate-950"
              byClassName="mt-1 text-[9px] font-medium tracking-[0.08em] text-slate-500"
            />
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3" aria-label="Navigasi utama">
            <Link
              href={portalLoginHref}
              className="rounded-full px-4 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950"
            >
              Masuk
            </Link>
            <Link
              href="/register"
              className="rounded-full bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
            >
              Daftar
            </Link>
          </nav>
        </div>
      </header>

      <section className="relative isolate">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[620px] bg-[radial-gradient(ellipse_at_50%_0%,rgba(16,185,129,0.11),transparent_68%)]" />
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 pt-20 pb-24 sm:px-8 sm:pt-28 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-32">
          <div className="mx-auto max-w-2xl text-center lg:mx-0 lg:text-left">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-emerald-50/80 px-3.5 py-2 text-xs font-semibold tracking-wide text-emerald-800">
              <span className="size-1.5 rounded-full bg-emerald-600" />
              PORTAL LAYANAN WARGA KELURAHAN TELUK
            </div>

            <h1 className="text-[2.75rem] leading-[1.08] font-semibold tracking-[-0.065em] text-slate-950 sm:text-6xl lg:text-[4.25rem]">
              Lingkungan bersih,
              <span className="block text-emerald-700">layanan lebih tertata.</span>
            </h1>
            <p className="mx-auto mt-7 max-w-xl text-base leading-8 text-slate-600 sm:text-lg lg:mx-0">
              Urus kebutuhan layanan persampahan dari satu tempat. Periksa tagihan retribusi, pantau
              pembayaran, simpan kuitansi, dan sampaikan keluhan tanpa harus mencari informasi ke
              banyak tempat.
            </p>

            <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <Link
                href={portalLoginHref}
                className="inline-flex min-h-14 items-center justify-center gap-3 rounded-full bg-emerald-700 px-7 text-sm font-semibold text-white shadow-lg shadow-emerald-900/15 transition-all hover:-translate-y-0.5 hover:bg-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                Masuk ke layanan
                <ArrowRightIcon />
              </Link>
              <Link
                href="/register"
                className="inline-flex min-h-14 items-center justify-center rounded-full border border-emerald-200 px-7 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                Daftar akun warga
              </Link>
              {initialAdminSetupAvailable ? (
                <Link
                  href="/setup"
                  className="inline-flex min-h-14 items-center justify-center rounded-full border border-emerald-200 px-7 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  Setup admin pertama
                </Link>
              ) : null}
            </div>
            <p className="mt-4 text-sm text-slate-500">
              Akun aktif setelah data pelanggan diverifikasi dan disetujui administrator.
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs font-medium text-slate-500 lg:justify-start">
              <span className="inline-flex items-center gap-2">
                <CheckIcon /> Informasi tagihan lebih jelas
              </span>
              <span className="inline-flex items-center gap-2">
                <CheckIcon /> Layanan warga dalam satu portal
              </span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[560px] lg:ml-auto">
            <div className="absolute -inset-5 -z-10 rounded-[2.5rem] bg-emerald-100/70 blur-3xl" />
            <div className="overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-[0_32px_100px_-45px_rgba(15,23,42,0.35)]">
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                <div>
                  <p className="text-xs font-medium text-slate-500">PORTAL WARGA</p>
                  <BrandWordmark
                    className="mt-1"
                    nameClassName="text-base font-semibold tracking-tight text-slate-900"
                    byClassName="mt-0.5 text-[9px] font-medium tracking-[0.06em] text-slate-500"
                  />
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  DIGITAL
                </span>
              </div>

              <div className="space-y-5 bg-slate-50/70 p-5 sm:p-7">
                <div className="rounded-2xl bg-gradient-to-br from-emerald-800 to-emerald-600 p-6 text-white shadow-lg shadow-emerald-900/10">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-emerald-100">Sistem terpadu</p>
                      <p className="mt-2 max-w-xs text-2xl leading-tight font-semibold tracking-tight">
                        Urus layanan persampahan dengan praktis.
                      </p>
                    </div>
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
                      <LeafIcon />
                    </span>
                  </div>
                  <div className="mt-8 flex items-center gap-2 text-xs font-medium text-emerald-50">
                    <ShieldIcon />
                    Informasi layanan mudah diakses warga
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <PreviewTile
                    icon={<ReceiptIcon />}
                    label="Tagihan"
                    detail="Cek tagihan retribusi"
                  />
                  <PreviewTile
                    icon={<WalletIcon />}
                    label="Pembayaran"
                    detail="Pantau status pembayaran"
                  />
                  <PreviewTile icon={<UsersIcon />} label="Kuitansi" detail="Bukti pembayaran" />
                  <PreviewTile icon={<ChartIcon />} label="Pengaduan" detail="Sampaikan keluhan" />
                </div>

                <Link
                  href={portalLoginHref}
                  className="group flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <ReceiptIcon />
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-slate-900">
                      Periksa informasi layanan
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-slate-500">
                      Cek tagihan, pembayaran, dan tindak lanjut pengaduan saat Anda membuka portal
                      warga.
                    </p>
                  </div>
                  <ArrowRightIcon />
                </Link>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 bg-white px-6 py-4 text-[11px] font-medium text-slate-400">
                <span>LAYANAN KELURAHAN TELUK</span>
                <span>MUDAH · TERTATA · TRANSPARAN</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-slate-200/70 bg-slate-50/70">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold tracking-[0.2em] text-emerald-700 uppercase">
              Fitur layanan
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.05em] text-slate-950 sm:text-4xl">
              Semua lebih tertata.
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-600">
              Semua yang Anda perlukan untuk memantau kewajiban retribusi dan mengakses layanan
              persampahan Kelurahan Teluk.
            </p>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-3">
            <FeatureCard
              icon={<ReceiptIcon />}
              number="01"
              title="Cek tagihan Anda"
              description="Lihat informasi tagihan retribusi sampah, periode pembayaran, dan jumlah yang perlu dibayarkan melalui akun warga."
            />
            <FeatureCard
              icon={<UsersIcon />}
              number="02"
              title="Riwayat pembayaran & kuitansi"
              description="Periksa status pembayaran, telusuri riwayat transaksi, dan akses kuitansi sebagai bukti pembayaran Anda."
            />
            <FeatureCard
              icon={<ChartIcon />}
              number="03"
              title="Informasi & pengaduan"
              description="Temukan pengumuman layanan, sampaikan keluhan atau kendala pengangkutan, dan pantau informasi tindak lanjutnya."
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
        <div className="relative overflow-hidden rounded-[2rem] bg-slate-950 px-7 py-12 text-center sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute -top-36 -right-24 size-96 rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-40 -left-24 size-96 rounded-full bg-teal-500/15 blur-3xl" />
          <div className="relative mx-auto max-w-2xl">
            <p className="text-xs font-bold tracking-[0.2em] text-emerald-300 uppercase">
              Mulai dari sini
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.05em] text-white sm:text-4xl">
              Urus layanan warga dengan lebih mudah.
            </h2>
            <p className="mt-4 text-sm leading-7 text-slate-300 sm:text-base">
              Masuk ke portal warga untuk melihat tagihan, memeriksa pembayaran, mengakses kuitansi,
              dan menyampaikan pengaduan.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href={portalLoginHref}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-50"
              >
                Buka portal warga <ArrowRightIcon />
              </Link>
              <Link
                href="/register"
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/30 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
              >
                Daftar akun warga
              </Link>
              {initialAdminSetupAvailable ? (
                <Link
                  href="/setup"
                  className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/30 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
                >
                  Setup admin pertama
                </Link>
              ) : null}
            </div>
            <p className="mt-4 text-sm text-slate-400">
              Akun aktif setelah data pelanggan diverifikasi dan disetujui administrator.
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200/80">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 text-center sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:text-left">
          <div className="flex items-center justify-center gap-2.5 sm:justify-start">
            <span className="flex size-8 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <LeafIcon />
            </span>
            <BrandWordmark
              nameClassName="text-sm font-semibold tracking-tight text-slate-800"
              byClassName="mt-0.5 text-[8px] font-medium tracking-[0.05em] text-slate-500"
            />
          </div>
          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} Kelurahan Teluk. Sistem Manajemen Retribusi Sampah.
          </p>
          <p className="text-xs font-medium text-slate-400">
            Portal layanan persampahan untuk warga Kelurahan Teluk.
          </p>
        </div>
      </footer>
    </main>
  );
}

function FeatureCard({
  icon,
  number,
  title,
  description,
}: {
  icon: React.ReactNode;
  number: string;
  title: string;
  description: string;
}) {
  return (
    <article className="group rounded-3xl border border-slate-200/80 bg-white p-7 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-[0_24px_60px_-36px_rgba(15,23,42,0.3)] sm:p-8">
      <div className="flex items-center justify-between">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-700 group-hover:text-white">
          {icon}
        </span>
        <span className="text-xs font-semibold tracking-[0.16em] text-slate-300">{number}</span>
      </div>
      <h3 className="mt-7 text-lg font-semibold tracking-tight text-slate-950">{title}</h3>
      <p className="mt-3 text-sm leading-7 text-slate-600">{description}</p>
    </article>
  );
}

function PreviewTile({
  icon,
  label,
  detail,
}: {
  icon: React.ReactNode;
  label: string;
  detail: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
      <span className="flex size-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
        {icon}
      </span>
      <p className="mt-4 text-sm font-semibold text-slate-900">{label}</p>
      <p className="mt-1 text-[11px] leading-5 text-slate-500">{detail}</p>
    </div>
  );
}

function LeafIcon() {
  return (
    <svg
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20.5 3.5C12 3.5 5 6.5 5 13.5a6 6 0 006 6c7 0 9.5-8 9.5-16Z" />
      <path d="M3.5 21c3-5 7-8.5 13-12" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg
      className="size-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      className="size-4 text-emerald-600"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m5 12 4 4L19 6" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg
      className="size-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function ReceiptIcon() {
  return (
    <svg
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 3v18l4-2 4 2 4-2 4 2V3l-4 2-4-2-4 2-4-2Z" />
      <path d="M8 9h8M8 13h6" />
    </svg>
  );
}

function WalletIcon() {
  return (
    <svg
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6.5A2.5 2.5 0 015.5 4H20v16H5.5A2.5 2.5 0 013 17.5v-11Z" />
      <path d="M3 7h17M16 13h4" />
      <path d="M16 13h.01" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M16 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M10 11a4 4 0 100-8 4 4 0 000 8ZM20 8v6M23 11h-6" />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 19V5M4 19h17M8 15l4-4 3 2 5-6" />
      <path d="M16 7h4v4" />
    </svg>
  );
}
