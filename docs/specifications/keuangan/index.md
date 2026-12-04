# Spesifikasi Modul: Keuangan Internal

## 1. Identitas

- **Nama:** Keuangan
- **Route:** /keuangan
- **Modul:** keuangan
- **Jenis:** spesifikasi fungsional normatif.

## 2. Tujuan

Mencatat pengeluaran organisasi secara terstruktur, termasuk kebutuhan operasional, gaji bulanan, honor, dan pengeluaran lainnya. Semua pengeluaran harus terhubung ke buku kas sehingga saldo dan laporan kas dapat direkonsiliasi dari jurnal sumber.

## 3. Aktor dan hak akses

- **Bendahara:** membaca data dan mencatat transaksi melalui `keuangan.baca` dan `keuangan.tulis`.
- **Ketua:** membaca seluruh rincian transaksi melalui `keuangan.detail.baca` dalam mode read-only; tidak dapat memanggil mutasi.
- **Role lain:** tidak memiliki akses ke route maupun data modul ini.
- Akses ditegakkan pada navigasi, server page, dan server action. Server action mutasi mensyaratkan role Bendahara dan `keuangan.tulis`.

## 4. Ringkasan tampilan

Dashboard periode menampilkan total pengeluaran, total gaji/honor, total operasional, jumlah transaksi, form pencatatan, dan riwayat pengeluaran. Periode dapat dipilih menggunakan kalender bulan.

Riwayat memuat tanggal, jenis, kategori/komponen, penerima, keterangan, nominal, nomor bukti, dan pencatat. Maksimal 100 transaksi terbaru ditampilkan untuk satu periode.

## 5. Jenis dan kategori pengeluaran

Jenis transaksi:

1. **Operasional:** BBM, perawatan kendaraan, alat kebersihan, perlengkapan petugas, listrik/komunikasi, ATK/administrasi, dan kebutuhan rutin lainnya.
2. **Gaji:** gaji bulanan per penerima.
3. **Lainnya:** honor kegiatan, tunjangan, kegiatan sosial, perbaikan fasilitas, biaya tak terduga, dan pengeluaran insidental.

Kategori/komponen disimpan sebagai teks terkontrol panjang maksimal 100 karakter agar dapat mengikuti kebutuhan organisasi. Penerima wajib diisi untuk transaksi gaji.

## 6. Formulir dan validasi

Form wajib berisi buku kas, tanggal transaksi, jenis, kategori, nominal, dan keterangan. Nomor bukti dan penerima selain gaji bersifat opsional.

Validasi server:

- Nominal berupa integer rupiah positif maksimal 15 digit.
- Tanggal kalender valid dan harus berada pada periode buku kas yang dipilih.
- Buku kas harus berstatus draft atau dibuka kembali.
- Saldo tersedia dihitung dari saldo awal, setoran terverifikasi/berselisih yang sudah disetor, dan seluruh jurnal kas pada buku tersebut. Pengeluaran yang melebihi saldo ditolak.
- Pencatatan gaji memerlukan nama penerima dan dibatasi satu catatan per penerima (normalisasi huruf besar/kecil dan spasi) per periode.
- Keterangan minimal 3 dan maksimal 500 karakter; nomor bukti maksimal 100 karakter.
- Tidak ada nilai saldo atau pencatat yang dipercaya dari client.

## 7. Alur bisnis

1. Bendahara memilih periode dan buku kas yang masih terbuka.
2. Bendahara memilih jenis dan kategori pengeluaran, mengisi rincian, nominal, tanggal, serta penerima jika gaji.
3. Server mengunci baris buku kas untuk mencegah dua pengeluaran bersamaan melewati validasi saldo.
4. Server memeriksa status buku, kecocokan periode, saldo kas, dan duplikasi gaji.
5. Dalam satu transaksi database, sistem membuat jurnal PENGELUARAN, menyimpan rincian pengeluaran yang merujuk jurnal tersebut, dan menulis audit log.
6. Jurnal otomatis diperhitungkan dalam total pengeluaran dan saldo akhir ketika buku kas ditutup.
7. Buku kas yang sudah ditutup tidak dapat menerima transaksi baru sampai dibuka kembali melalui alur periode yang berlaku.

Pembayaran gaji dicatat sebagai bukti bahwa pembayaran telah dilakukan secara manual oleh organisasi. Modul tidak mengirim transfer, menjalankan payroll otomatis, atau menandai pembayaran eksternal tanpa tindakan Bendahara.

## 8. Integritas, koreksi, dan audit

- Nilai rupiah disimpan sebagai bigint dalam satuan rupiah.
- Setiap catatan pengeluaran memiliki satu referensi unik ke jurnal kas keluar.
- Penghapusan atau pengubahan transaksi final tidak disediakan. Koreksi harus dilakukan melalui jurnal pembalik/penyesuaian yang mempertahankan transaksi asal dan alasan koreksi.
- Audit mencatat aktor, waktu, periode, jenis, kategori, penerima, nominal, nomor bukti, dan referensi jurnal.
- Pengeluaran tidak boleh dicatat ulang sebagai pemasukan atau mengubah transaksi pembayaran iuran/setoran.

## 9. Relasi modul

- **Kas:** jurnal kas keluar dan penutupan periode.
- **Setoran:** sumber penerimaan kas yang dipakai dalam validasi saldo.
- **Audit:** jejak pencatatan transaksi.
- **Laporan:** ringkasan arus kas dan pengeluaran per kategori/periode.

## 10. Kriteria penerimaan

- Hanya role Bendahara dapat membuka halaman dan menjalankan action modul Keuangan.
- Role lain ditolak meskipun memanggil server action secara langsung.
- Pengeluaran tersimpan sebagai rincian dan jurnal kas dalam satu transaksi atomik.
- Periode buku kas harus sama dengan bulan tanggal transaksi dan buku kas tidak boleh tertutup.
- Saldo yang tidak cukup menolak transaksi tanpa meninggalkan jurnal atau audit parsial.
- Satu penerima tidak dapat dicatat dua kali sebagai gaji pada periode yang sama, termasuk variasi kapitalisasi/spasi.
- Penutupan buku kas menghitung pengeluaran Keuangan tepat satu kali.
- Riwayat, audit, kondisi kosong, validasi, dan pesan kegagalan tersedia.


## 11. Kebijakan persetujuan dan akses pengawasan

- Batas pengeluaran mandiri Bendahara adalah **kurang dari Rp100.000**.
- Pengeluaran tepat Rp100.000 atau lebih wajib diajukan dan disetujui Ketua sebelum jurnal pengeluaran dan realisasi dibuat.
- Pengaju tidak dapat menyetujui pengajuannya sendiri. Penolakan atau permintaan revisi wajib memiliki alasan.
- Ketua memiliki akses baca seluruh rincian pengeluaran, termasuk bukti, penerima, kategori, tanggal, nominal, pencatat, dan referensi jurnal. Ketua tidak memiliki form mutasi.

**Status implementasi:** pembacaan detail oleh Ketua tersedia secara read-only. Gate approval Rp100.000 sudah aktif melalui antrean persetujuan Ketua; detail workflow dijelaskan pada bagian 12.


## 12. Workflow persetujuan pengeluaran (diimplementasikan)

- Pengeluaran di bawah Rp100.000 diposting langsung oleh Bendahara.
- Pengeluaran Rp100.000 atau lebih membuat baris `permintaan_persetujuan` jenis `pengeluaran_keuangan`; payload divalidasi ulang saat keputusan.
- Antrean Ketua tersedia pada `/persetujuan`. Hanya Ketua dengan permission `persetujuan.baca` yang dapat membukanya.
- Keputusan dilakukan Ketua dengan `pengeluaran.setujui`. Pengaju tidak boleh memutus permintaannya sendiri. Penolakan memerlukan alasan minimal 5 karakter.
- Persetujuan mengunci permintaan dan buku kas, memeriksa status periode, tanggal/periode dan saldo terkini, lalu memasukkan `kas_transaksi` dan `pengeluaran_keuangan` serta memperbarui permintaan secara atomik.
- Permintaan yang ditolak tidak membuat transaksi kas. Kegagalan validasi atau saldo tidak cukup membiarkan permintaan tetap menunggu.
- Audit mencatat pengajuan, persetujuan, dan penolakan.


## 13. Riwayat pengajuan Bendahara

Halaman `/keuangan` menampilkan maksimal 20 pengajuan pengeluaran milik Bendahara yang sedang masuk maupun telah diputuskan. Informasi mencakup nominal, status, waktu pengajuan/keputusan, dan alasan Ketua. Query dibatasi dengan `diajukan_oleh = session.user.id`; Bendahara tidak dapat membaca pengajuan milik akun lain.


## 14. Pengesahan laporan bulanan (diimplementasikan)

Laporan diajukan Bendahara setelah buku kas ditutup. Ketua hanya dapat mengesahkan snapshot yang masih cocok dengan buku kas tertutup; perubahan status, waktu penutupan, atau total menghalangi pengesahan. Laporan yang disahkan menjadi catatan resmi periode tanpa mengubah transaksi keuangan.


## 14. Pengesahan laporan bulanan (diimplementasikan)

Laporan diajukan Bendahara setelah buku kas ditutup. Ketua hanya dapat mengesahkan snapshot yang masih cocok dengan buku kas tertutup; perubahan status, waktu penutupan, atau total menghalangi pengesahan. Laporan yang disahkan menjadi catatan resmi periode tanpa mengubah transaksi keuangan. Buku kas yang sudah memiliki laporan disahkan tidak dapat dibuka kembali melalui aksi pembukaan biasa.
