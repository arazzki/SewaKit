# Titik COD custom

Permintaan: penyewa dan pemilik tidak harus COD di 4 titik yang ditentukan aplikasi. Kalau tempatnya tidak cocok, pemilik bisa menawar titik lain.

Tujuan: janji COD mengikuti kesepakatan kedua pihak, dan catatan di aplikasi selalu sama dengan kesepakatan itu, karena catatan itulah yang dipakai laporan tidak hadir dan Admin.

## Keadaan sekarang

- Pilihan tempat hanya dibatasi di form sewa dan form barang. Server sudah menerima teks apa pun.
- Form sewa selalu mulai dari Lobi TULT dan mengabaikan titik COD yang dipilih pemilik.
- Setelah pengajuan dikirim, tempat dan jam tidak bisa diubah.
- Kontak WhatsApp baru terbuka setelah lunas.

## Yang dibuat

**1. Tempat lain.** Di form sewa dan form barang, 4 titik lama tetap ada, ditambah pilihan "Tempat lain" yang membuka kolom isian.

- Isi 5 sampai 150 karakter, spasi di ujung dibuang.
- Keterangan di bawah kolom: "Pilih tempat yang terang dan ramai, utamakan area kampus. Jangan tulis alamat lengkap atau nomor HP." Lokasinya tidak diperiksa aplikasi.
- Form sewa mulai dari titik COD barang yang dipilih. Kalau barangnya diganti, titiknya ikut berganti selama penyewa belum mengubahnya sendiri.

**2. Usulan sebelum disetujui.** Di Permohonan Masuk, pemilik punya tombol ketiga, "Usulkan Titik Lain": tempat, jam, dan pesan singkat (opsional, maksimal 300 karakter).

```text
┌──────────────────────────────────────────┐
│ Siti mengusulkan titik COD lain          │
│ Awal  : Lobi TULT, 13.00                 │
│ Usulan: Kantin Asrama Putri, 15.00       │
│ "Saya ada kelas sampai jam 3"            │
│ [Setuju]            [Batalkan Pengajuan] │
└──────────────────────────────────────────┘
```

- Penyewa setuju: tempat dan jam berubah, pengajuan langsung disetujui, dan penyewa bisa membayar.
- Pemilik masih bisa menyetujui tempat awal, menolak, atau mengganti usulannya selama belum dijawab.
- Batas 24 jam pengajuan tidak diulang. Kalau lewat, alasan pembatalannya "Usulan titik COD tidak dijawab dalam 24 jam", bukan "Pemilik tidak merespons".

**3. Ubah titik COD setelah lunas.** Obrolannya di WhatsApp; aplikasi mencatat hasilnya. Di detail sewa, penyewa atau pemilik mengisi "Ubah Titik COD", lalu pihak lain memilih Setuju atau Tolak.

- Janji lama berlaku sampai usulan disetujui, termasuk untuk laporan tidak hadir.
- Tertutup kalau jam COD lama sudah lewat atau penyewa sudah mengisi checklist pengambilan. Tanpa batas ini, usulan bisa dipakai untuk menghindari laporan tidak hadir.
- Setelah disetujui, data serah terima ikut berubah pada saat yang sama.

**Aturan bersama**

- Hanya tempat dan jam yang bisa diusulkan. Tanggal, biaya, dan jadwal barang tetap.
- Jam usulan harus belum lewat, saat diusulkan dan saat disetujui.
- Usulan yang sama persis dengan janji sekarang ditolak.
- Hanya ada satu usulan aktif; usulan baru dari pihak mana pun menggantikan yang lama.
- Pengusul tidak bisa menyetujui usulannya sendiri. Kalau usulan berganti saat pihak lain sedang membacanya, persetujuannya ditolak dan halaman diminta dimuat ulang.
- Usulan, persetujuan, dan penolakan masuk ke notifikasi dan email pihak lain.
- Batas potongan 12 jam untuk pembatalan mengikuti jam COD terakhir yang disepakati.

## Database

Kolom baru di `rentals`, semuanya boleh kosong: `cod_proposed_by`, `cod_proposed_location`, `cod_proposed_at` (waktu COD yang diusulkan), `cod_proposal_note`. Dikosongkan setelah usulan dijawab atau sewa berpindah status. Tidak ada kolom lama yang dihapus atau diganti.

## Tidak dikerjakan

Chat, peta, pengecekan lokasi, riwayat usulan, tempat pengembalian yang berbeda, dan membuka kontak sebelum lunas.

Tempat custom dari pemilik ikut muncul di filter titik COD katalog, karena filter itu mengikuti barang yang ada.

## Pilihan yang dipertimbangkan

| Cara | Untung dan rugi |
|---|---|
| Usulan hanya sebelum disetujui | Paling cepat dibuat, tetapi perubahan lewat WhatsApp tidak tercatat |
| **Usulan sebelum disetujui dan setelah lunas** (dipilih) | Catatan selalu sesuai kesepakatan; caranya sama di dua tahap |
| Chat di aplikasi | Lebih bebas, tetapi tetap butuh tombol persetujuan dan WhatsApp sudah ada |
| Komentar di halaman barang | Cocok untuk bertanya soal barang, tidak untuk janji COD karena terbaca semua orang |

## Pembuktian

- Tes server: kedua tahap usulan, siapa yang boleh menjawab, jam yang sudah lewat, usulan yang berganti, batas 24 jam, checklist yang sudah diisi, data serah terima ikut berubah, dan notifikasi.
- Dicoba di browser sebagai Budi dan Siti, termasuk ukuran HP, dengan database terpisah.
- Semua tes lama tetap lulus.
