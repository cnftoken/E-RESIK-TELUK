# ADR-10: Rekonsiliasi `pembayaran.catat` untuk Bendahara

## Konteks

PRD Bagian 4.2 (matriks modul) memberi Bendahara (BD) hak **T** (tambah/ubah) pada
modul Pembayaran. Namun Lampiran B (daftar kode permission) mencantumkan
`pembayaran.catat` hanya untuk SI. Ini adalah inkonsistensi internal PRD yang
memengaruhi keuangan: Bendahara adalah pemegang kas dan harus dapat mencatat
pembayaran.

## Keputusan

`Permission.PEMBAYARAN_CATAT` diberikan kepada **SI dan BD**. SI mencatat
pembayaran tunai lapangan; BD mencatat pembayaran non-tunai dan pembayaran yang
direkonsiliasi dengan setoran. Kode `pembayaran.batalkan` tetap hanya BD
(maker-checker, BR-11) dan `pembayaran.setujui_batal` untuk BD (bukan pengusul)
dan KT.

## Alternatif

- Mengikuti Lampiran B secara literal (BD tidak dapat mencatat pembayaran).
  Ditolak karena membuat Bendahara tidak dapat menjalankan tugas kas.
- Memindahkan seluruh pencatatan ke SI. Ditolak karena bertentangan dengan 4.2.

## Konsekuensi

- Matriks `ROLE_PERMISSIONS` dan test `rbac-matrix` mencerminkan keputusan ini.
- Setiap penambahan/penolakan akses tetap diuji per sel.
- Tidak mengubah aturan bisnis lain; hanya menyelaraskan dua bagian PRD.
