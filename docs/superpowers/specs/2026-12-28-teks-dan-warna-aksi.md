# Teks lebih besar, lebih singkat, dan warna tombol keputusan

Permintaan: teks dibesarkan sedikit, terutama navigasi; audit seluruh tampilan; warna tombol setuju dan tolak harus jelas bedanya; hapus daftar titik COD di footer dan sederhanakan teks supaya tinggal info penting.

## Hasil audit

| Kode | Temuan | Bukti |
|---|---|---|
| T1 | Teks utama web terlalu kecil | `text-xs` (12px) dipakai 388 kali, termasuk isi form, tabel, dan tombol |
| T2 | Semua teks navigasi 12px, sama kecilnya dengan catatan kaki | `Navbar.tsx` |
| T3 | Ada teks 10px dan 11px | `Badge`, `ExpandDetails`, `GlidePillTabs`, `InfoHoverCard`, `ChecklistPhotos` |
| W1 | Merah merek dan merah bahaya hampir sama (kontras antarwarna 1,31), padahal artinya beda | `accent` `#c83e2b`, `danger` `#b42318` |
| W2 | "Bayar" dan "Simpan Keputusan" merah seperti tombol tolak | `PaymentDetail`, `payments/page`, `rentals/request`, `RentalDetailClient`, `DisputeQueue` |
| W3 | Tombol hitam berubah merah saat disorot, termasuk "Ya, tarik" | `Button` varian `default` dan `primary`, serta tombol manual di katalog, serah terima, dan notifikasi |
| W4 | "Setujui Pemeriksaan" berwarna hitam, bukan hijau | `StagePanels` |
| W5 | Hijau setuju terlalu gelap, sulit dibedakan dari hitam (kontras 1,66) | `forest` `#1b4332` |
| W6 | Garis tombol tolak nyaris tidak terlihat (kontras 1,3) | `danger-border` di atas `canvas` |
| W7 | Tulisan tombol nonaktif pudar (kontras 3,31) | `disabled:opacity-50` |
| W8 | "Konfirmasi Tolak" dan "Konfirmasi Pembatalan" memakai merah merek, sedangkan penolakan lain memakai merah bahaya | `owner/requests`, `CancelForm`, `NoShowForm` |
| S1 | Label kecil di atas judul mengulang judulnya ("Notifikasi" di atas "Notifikasi Aktivitas & Pengingat Sewa") | semua `PageHeader` |
| S2 | Judul dan isi menu terlalu panjang | tabel di bawah |
| S3 | Footer berisi 16 tautan, sebagian besar sudah ada di navigasi | `Footer.tsx` |
| S4 | Tulisan "deposit kembali 100%" tidak tepat, karena denda bisa memotongnya | `ItemCard`, `ItemBookingInteractive`, `bantuan` |
| S5 | Contoh isi FAQ tidak pernah tampil | `SEWAKIT_ACCORDION_ITEMS` |

## Yang diinginkan

**Ukuran teks**

| Nama | Sekarang | Baru |
|---|---|---|
| `text-2xs` (baru, paling kecil di web) | 10px dan 11px | 13px |
| `text-xs` | 12px | 15px |
| `text-sm` | 14px | 16px |
| `text-base` | 16px | 18px |
| `text-nav` (baru) | 12px | 15px di layar 1280px ke atas, 13px di 1024 sampai 1279px |

Navigasi tetap satu baris di 1024, 1280, dan 1440px untuk tamu, mahasiswa, dan moderator. Tidak ada halaman yang bisa digeser ke samping di 390px dan 1440px.

**Arti warna tombol**

| Arti | Tampilan | Varian `Button` |
|---|---|---|
| Setuju, terima, selesaikan | Hijau penuh `#1f7a4d`, tulisan putih | `forest` |
| Membuka penolakan, hapus, atau keberatan | Putih, garis dan tulisan `#b42318` | `danger` |
| Memastikan penolakan, hapus, atau pembatalan | Merah penuh `#b42318`, tulisan putih | `danger-solid` |
| Aksi utama yang netral: bayar, simpan, kirim | Hitam, saat disorot abu gelap `#3f3e3b` | `default` |
| Batal, kembali | Garis abu | `outline` |
| Ajakan di navigasi ("Daftar") | Merah merek | `accent` |

- Setuju dan tolak yang berdampingan selalu punya ikon (centang dan silang), jadi tetap jelas bagi yang buta warna.
- Kontras tulisan minimal 4,5, termasuk tombol nonaktif. Kontras garis minimal 3 hanya berlaku untuk tombol aktif.

**Teks lebih singkat**

Yang dipertahankan: nominal, batas waktu, aturan denda dan refund, pesan error, peringatan yang tidak bisa dibatalkan, dan info privasi. Yang dihapus: pengulangan judul, kalimat promosi, dan penjelasan yang sudah jelas dari tombolnya.

Judul halaman (label kecil di atasnya dihapus semua):

| Sekarang | Baru |
|---|---|
| Peralatan Praktikum & Kegiatan Kampus | Katalog Alat |
| Notifikasi Aktivitas & Pengingat Sewa | Notifikasi |
| Dompet Pendapatan & Penarikan Dana | Dompet |
| Kelola Barang Sewaan Saya | Barang Saya |
| Permohonan Sewa Masuk | Permohonan Masuk |
| Pembayaran Sewa & Deposit | Pembayaran |
| Pengambilan & Pengembalian Alat | Serah Terima |
| Pembatalan Pesanan & Laporan Tidak Hadir COD | Pembatalan & Tidak Hadir |
| Ajukan Sewa & Jadwal Pengambilan | Ajukan Sewa |
| Penilaian Penyewa & Pemilik Alat | Ulasan |
| Aturan Sewa, Rekber, & Perlindungan Deposit | Bantuan |
| Cara Kerja Sewa di SewaKit | Cara Kerja |
| Dashboard Moderator SewaKit | Dashboard |
| Kelola Kategori Alat | Kategori Alat |
| Penarikan Dana Pemilik | Penarikan Dana |

Nama menu navigasi (keterangan di bawah nama tidak ditampilkan):

| Sekarang | Baru |
|---|---|
| Pembayaran Rekber | Pembayaran |
| Serah Terima COD | Serah Terima |
| Pembatalan Sewa | Pembatalan |
| Permohonan Sewa Masuk | Permohonan Masuk |
| Barang Sewaan Saya | Barang Saya |
| Dompet & Penarikan | Dompet |

Perkiraan harga di detail barang: baris "Biaya Gateway Xendit" Rp2.500 dihapus, karena tagihan sebenarnya hanya sewa dan deposit.

Bagian lain:

| Tempat | Baru |
|---|---|
| Beranda, kalimat pembuka | Pinjam alat dari sesama mahasiswa Tel-U. Uang ditahan sampai alat kembali, ketemuan di kampus. |
| Beranda, judul kategori | Cari per Kategori |
| Beranda, judul alat populer | Sering Disewa |
| Beranda, info "Tahan Jadwal" | Tanggal dikunci 24 jam sambil menunggu jawaban pemilik. |
| Beranda, info "Batas Bayar" | Bayar dalam 2 jam setelah disetujui. |
| Info deposit di kartu dan detail barang | Deposit kembali setelah barang dicek, dikurangi denda kalau ada. |
| Serah terima, langkah 1 | 1. Cek kondisi barang |
| Serah terima, langkah 2 | 2. Tunjukkan kode ke pemilik |
| Serah terima, sisi pemilik | Menunggu penyewa mengecek barang; Masukkan kode dari penyewa; Cek barang yang kembali; Kondisi saat diambil; Perbandingan kondisi; Ajukan keberatan |
| Bantuan | Tiga kartu ringkasan dan kartu "Butuh bantuan mediasi" dihapus. Setiap jawaban FAQ satu kalimat, maksimal 110 karakter. |
| Cara Kerja | Setiap langkah maksimal 80 karakter |

Footer: logo, satu kalimat "Sewa alat antar mahasiswa Telkom University.", dan lima tautan (Katalog, Cara Kerja, Sewakan Alat, Ulasan, Bantuan), lalu baris hak cipta "© 2026 SewaKit". Daftar titik COD dan "Transaksi dilindungi rekening bersama" dihapus. Dashboard moderator tetap bisa dibuka dari navigasi admin.

## Tidak termasuk

Mengubah susunan halaman di luar yang disebut di atas, warna merek, atau backend.
