# Deposit bertingkat

Status: siap dikerjakan di sesi terpisah.

Permintaan: deposit jangan membuat orang batal menyewa barang murah. Contoh di katalog: Arduino 4 hari hanya Rp40.000, tetapi yang dibayar di depan Rp140.000.

Tujuan: barang murah bisa disewa tanpa deposit, dan pemilik tetap punya jalan menagih kalau barangnya telat, rusak, atau hilang.

## Keadaan sekarang

- Pemilik bebas mengisi deposit dari Rp0 sampai Rp100 juta.
- Denda dibatasi sebesar deposit. Kalau depositnya Rp0, barang hilang pun dendanya Rp0.
- Siapa pun bisa mendaftar dengan email apa saja. NIM boleh kosong dan tidak diperiksa.
- Nilai barang tidak dicatat.
- Saldo pemilik hanya bisa terisi satu kali per sewa.

## Yang dibuat

**1. Verifikasi mahasiswa.** Wajib sebelum mengajukan sewa. Melihat katalog dan menyewakan barang tidak perlu verifikasi.

- Pengguna mengisi email `@student.telkomuniversity.ac.id`, lalu memasukkan kode 6 angka yang dikirim ke sana. Email untuk masuk tidak berubah.
- Kode berlaku 10 menit. Lima kali salah, terkunci 15 menit. Aturannya sama dengan kode masuk admin.
- Satu email kampus hanya untuk satu akun, jadi orang yang diblokir tidak bisa memverifikasi akun baru dengan email yang sama.
- Pengguna lama diminta verifikasi saat mengajukan sewa berikutnya. Sewa yang sedang berjalan tidak terganggu.

**2. Nilai barang dan deposit.** Pemilik wajib mengisi perkiraan nilai barang saat menambah atau mengubah barang.

| Nilai barang | Deposit |
|---|---|
| Sampai Rp300.000 | Rp0 secara bawaan. Pemilik boleh memakai deposit, maksimal 50% nilai barang |
| Di atas Rp300.000 | Ditentukan pemilik, maksimal 20% nilai barang |

- Batas dibulatkan ke bawah ke Rp1.000 terdekat.
- Nilai barang tampil di halaman barang dan form sewa kalau depositnya Rp0, karena itulah batas dendanya.
- Barang lama tetap memakai depositnya sampai pemilik mengubah barang itu. Nilainya tidak ditebak sistem.

**3. Batas denda.** Dicatat saat sewa diajukan, jadi perubahan barang tidak memengaruhi sewa lama.

| Sewa | Batas denda |
|---|---|
| Dengan deposit | Sebesar deposit, sama seperti sekarang |
| Tanpa deposit | Sebesar nilai barang |
| Tanpa deposit dan nilai barang belum diisi (barang lama) | Rp0, sama seperti sekarang |

Tarifnya tetap: satu hari harga sewa per hari telat, 50% dari batas untuk rusak, 100% untuk hilang. Admin memutuskan sengketa dari Rp0 sampai batas denda, dan bisa menurunkannya kalau nilai barang dilebih-lebihkan.

Form sewa menampilkan persetujuan yang wajib dicentang untuk sewa tanpa deposit:

```text
┌───────────────────────────────────────────────┐
│ Sewa 4 hari                        Rp40.000   │
│ Deposit                            Rp0        │
│ Dibayar sekarang                   Rp40.000   │
│                                               │
│ [ ] Kalau barang telat, rusak, atau hilang,   │
│     saya membayar dendanya, maksimal          │
│     Rp250.000 sesuai nilai barang.            │
└───────────────────────────────────────────────┘
```

**4. Tagihan denda.** Hanya untuk sewa tanpa deposit yang berakhir dengan denda.

- Dibuat bersamaan dengan sewa selesai, baik karena penyewa setuju, batas waktu lewat, maupun keputusan Admin.
- Uang sewa langsung masuk saldo pemilik. Uang denda menyusul setelah tagihan lunas.
- Penyewa membayar lewat Xendit dari halaman Deposit & Klaim. Tautan yang kedaluwarsa bisa dibuat ulang; tagihannya sendiri tidak kedaluwarsa.
- Selama belum lunas, penyewa tidak bisa mengajukan sewa baru. Pengajuannya yang masih menunggu juga tidak bisa disetujui. Sewa yang sudah dibayar tetap berjalan.
- Admin melihat tagihan yang belum lunas, mulai dari yang paling lama. Admin bisa menghapus tagihan dengan alasan tertulis, misalnya kalau sudah dibayar tunai. Tagihan yang dihapus tidak mengisi saldo pemilik.
- Admin yang menjadi pihak dalam sewa itu tidak bisa menghapus tagihannya.

**5. Batas sewa tanpa deposit.** Satu penyewa maksimal punya 2 sewa tanpa deposit yang belum berakhir, termasuk pengajuan, supaya satu akun tidak bisa membawa banyak barang sekaligus.

## Contoh uang

Arduino 4 hari, sewa Rp40.000, nilai barang misalnya Rp250.000, tanpa deposit:

| Kejadian | Dibayar di depan | Tagihan denda | Diterima pemilik |
|---|---|---|---|
| Selesai normal | Rp40.000 | Tidak ada | Rp40.000 |
| Telat 2 hari | Rp40.000 | Rp20.000 | Rp60.000 |
| Rusak | Rp40.000 | Rp125.000 | Rp165.000 |
| Hilang | Rp40.000 | Rp250.000 | Rp290.000 |

Angka pemilik untuk telat, rusak, dan hilang baru penuh setelah tagihan lunas.

## Database

- `users`: `campus_email` (unik) dan `campus_verified_at`, keduanya boleh kosong.
- `items`: `item_value`, boleh kosong untuk barang lama.
- `rentals` dan `handovers`: `fine_limit`. Baris lama diisi sebesar depositnya.
- `fine_bills`: satu tagihan per sewa, berisi nominal, status (belum bayar, lunas, dihapus), data tagihan Xendit, serta siapa yang menghapus dan alasannya.
- `wallet_credits`: tambah `type` (sewa atau denda). Aturan unik berubah dari per sewa menjadi per sewa dan jenis. Baris lama berjenis sewa.

## Yang harus dijaga saat membuatnya

- Tagihan denda dipisah dari tabel `payments`. Proses refund tiap menit menganggap isi tabel itu sebagai pembayaran sewa, jadi denda yang dibayar bisa ikut dikembalikan.
- Refund deposit tidak boleh negatif. Hitungan sekarang adalah deposit dikurangi denda, dan itu minus kalau depositnya Rp0. Ini berlaku di server, halaman serah terima, halaman sengketa Admin, dan teks notifikasi.
- Menyalakan atau mematikan barang lama tidak mewajibkan pengisian nilai barang. Yang wajib hanya mengubah lewat form barang.
- Akun yang diblokir tidak bisa masuk, jadi tidak bisa membayar tagihannya. Admin diberi tahu saat akan memblokir akun yang masih punya tagihan.
- Webhook Xendit harus mengenali kedua jenis tagihan, dan kabar lunas yang datang berulang hanya boleh mengisi saldo sekali.
- Kalau webhook tidak sampai, tagihan denda ikut dicek tiap menit seperti pembayaran sewa.
- Kalau tagihan dihapus Admin saat penyewa sedang membayar, tautan Xendit-nya dimatikan dulu. Kalau ternyata sudah lunas, penghapusannya ditolak.
- Batas 2 sewa tanpa deposit dicek dengan akun terkunci, supaya dua pengajuan bersamaan tidak lolos.
- Semua aturan dicek di server, bukan hanya disembunyikan di tampilan.

## Tidak dikerjakan

- Potongan deposit untuk penyewa dengan riwayat baik. Butuh aturan reputasi sendiri.
- Pemotongan denda dari saldo Dompet penyewa, bunga, dan penagih otomatis.
- Dana jaminan platform. Kalau tagihan tidak pernah dibayar, pemilik yang menanggung; ini harus tertulis di form barang.
- Pemeriksaan KTM atau NIM.
- Komisi dan biaya layanan, yang ditulis di desain terpisah.

## Pilihan yang dipertimbangkan

| Cara | Untung dan rugi |
|---|---|
| Batasi deposit saja | Paling cepat, tetapi barang murah tetap berdeposit |
| **Bertingkat dengan verifikasi dan tagihan denda** (dipilih) | Barang murah tanpa deposit; pemilik menanggung risiko tagihan tidak dibayar |
| Hapus semua deposit | Paling ringan bagi penyewa, tetapi risikonya terlalu besar untuk kamera dan proyektor |

Keputusan di dalam desain ini:

- **Verifikasi wajib untuk semua penyewa**, bukan hanya yang ingin tanpa deposit. Dengan begitu satu barang punya satu harga, dan semua penyewa jelas identitasnya.
- **Satu batas 20% untuk barang di atas Rp300.000**, bukan 20% dan 30% seperti usulan awal. Dengan 30%, barang senilai Rp10 juta berdeposit Rp3 juta, padahal deposit kamera di katalog sekarang Rp1,5 juta.
- Batas Rp300.000, 50%, 20%, dan 2 sewa adalah angka awal. Belum berdasarkan riset pengguna.

## Pembuktian

- Tes server: verifikasi (domain salah, kode salah, email kampus sudah dipakai), batas deposit, batas denda ketiga jenis sewa, tagihan dari tiga cara sewa selesai, larangan menyewa saat ada tagihan, batas 2 sewa, webhook berulang, saldo terisi dua jenis tepat sekali, dan penghapusan oleh Admin.
- Tes khusus: denda yang sudah dibayar tidak pernah di-refund.
- Sewa dan barang lama tetap menghasilkan pembagian uang yang sama.
- Dicoba di browser sebagai penyewa, pemilik, dan Admin, termasuk ukuran HP, dengan database terpisah dan Xendit mode test.
- Semua tes lama tetap lulus, kecuali yang memang mengubah aturan deposit dan perlu disesuaikan.
