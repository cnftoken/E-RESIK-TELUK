export type AppErrorCode =
  | 'PERIODE_TERKUNCI'
  | 'TAGIHAN_SUDAH_DIBAYAR'
  | 'PEMBAYARAN_SUDAH_DIBATALKAN'
  | 'PENGUSUL_TIDAK_BOLEH_MENYETUJUI'
  | 'AMBANG_PERSETUJUAN_KETUA'
  | 'TIDAK_BERHAK';

const MESSAGES: Record<AppErrorCode, string> = {
  PERIODE_TERKUNCI: 'Periode sudah dikunci dan tidak dapat diubah.',
  TAGIHAN_SUDAH_DIBAYAR: 'Tagihan sudah menerima pembayaran dan tidak dapat dibatalkan.',
  PEMBAYARAN_SUDAH_DIBATALKAN: 'Pembayaran sudah dibatalkan.',
  PENGUSUL_TIDAK_BOLEH_MENYETUJUI: 'Pengusul tidak boleh menyetujui permintaannya sendiri.',
  AMBANG_PERSETUJUAN_KETUA: 'Pembatalan di atas ambang memerlukan persetujuan Ketua.',
  TIDAK_BERHAK: 'Tidak berhak melakukan tindakan ini.',
};

export class AppError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode) {
    super(MESSAGES[code]);
    this.name = 'AppError';
    this.code = code;
  }
}
