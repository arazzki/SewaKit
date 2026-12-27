# Hasil Audit SewaKit dan Rancangan Navigasi

Tanggal: 28 Desember 2026. Dasar: `main` di `c569d4b`.

**Yang diperiksa:** navigasi, sesi, beranda, katalog, login, dan daftar di frontend; rute, login, kategori, katalog, dan dashboard di backend; lalu dicocokkan dengan laporan rancangan.
**Yang belum tuntas:** pengecekan lewat browser untuk akun penyewa, pemilik, dan admin. Itu diulang di tugas terakhir rencana.

## A. Bug yang diperbaiki

| No | Masalah | Bukti |
| :-- | :-- | :-- |
| A1 | Pengguna ter-logout kalau server gagal sekali saat halaman dibuka. Semua galat dianggap "token salah". | `RentalSessionContext.tsx`, `.catch` pada `/auth/me` |
| A2 | Jawaban 200 yang bukan JSON dianggap sukses dengan data `null`. | `lib/api.ts`, `response.json().catch(() => null)` |
| A3 | Login dan daftar bisa dicoba tanpa batas. Laporan (fitur 1) meminta pembatasan. | `routes/api.php`, grup `auth` |
| A4 | Huruf besar di email membuat login gagal di PostgreSQL, dan satu email bisa didaftarkan dua kali. | `AuthController::login`, `register` |
| A5 | Beranda dan menu katalog memakai data contoh, jadi jumlah dan daftar alat tidak sesuai database. | `app/page.tsx`, `Navbar.tsx` (`DUMMY_ITEMS`) |
| A6 | Kategori baru dari admin tidak muncul di menu, beranda, dan filter katalog. | `CatalogView.tsx`, `Navbar.tsx` (daftar tetap) |
| A7 | Titik merah lonceng menghitung permohonan masuk, bukan notifikasi yang belum dibaca. | `Navbar.tsx`, `pendingOwnerCount` |
| A8 | Titik COD barang (3 nama) berbeda dengan titik COD sewa (4 nama). | `lib/catalog.ts`, `lib/rentals.ts` |
| A9 | "Respon rata-rata < 25 menit" di detail barang adalah angka karangan. | `ItemDetailView.tsx` |
| A10 | Nama di navbar tidak ikut berubah setelah profil disimpan. | `profile/page.tsx` |
| A11 | Halaman 404 berbahasa Inggris, belum ada halaman galat, dan banyak judul tab sama semua. | `app/` tanpa `not-found.tsx` dan `error.tsx` |
| A12 | Label di form login dan daftar tidak terhubung ke kolomnya. | `login/page.tsx`, `register/page.tsx` |
| A13 | Login dan daftar meminta "Email Kampus". Keputusan pemilik proyek: cukup email biasa. | `login/page.tsx`, `register/page.tsx`, `bantuan/page.tsx` |

## B. Rancangan navigasi

1. **Beranda** (`/`) hanya berisi pembuka, kategori, dan alat populer. Bagian Cara Kerja dan pintasan peran dihapus.
2. **Cara Kerja** menjadi halaman sendiri di `/cara-kerja`: langkah penyewa, langkah pemilik, dan titik COD. Semua langkah langsung terbaca tanpa membuka popup.
3. Penanda menu aktif hanya mengikuti alamat halaman, tidak lagi mengikuti posisi scroll.
4. Isi menu:

| Peran | Menu utama |
| :-- | :-- |
| Tamu | Beranda, Katalog, Cara Kerja, Sewakan Alat, Bantuan |
| Mahasiswa | Beranda, Katalog, Sewaan Saya, Panel Pemilik, Bantuan |
| Moderator | Dashboard, Kategori Alat, Mediasi Sengketa, Penarikan Dana, Katalog |

5. Mahasiswa membuka Cara Kerja dari menu akun, halaman Bantuan, dan footer.
6. Teks menu selalu satu baris. Kotak cari di navbar tampil mulai lebar 1280 px, karena di bawah itu tempatnya tidak cukup.

## C. Belum sesuai laporan, di luar rencana ini

Ini fitur baru, bukan perbaikan, jadi perlu rencana terpisah kalau tim mau mengerjakannya.

| Fitur | Yang diminta laporan | Kondisi sekarang |
| :-- | :-- | :-- |
| 1 | Login admin dengan kode OTP | Kolomnya ada, tapi tidak dicek |
| 1 | Pemblokiran akun bermasalah | Belum ada |
| 1 | Sesi login JWT | Memakai token Sanctum |
| 3 | Menyusun paket dari beberapa barang | Hanya bisa memberi nama "paket" |
| 5 | Filter tanggal di katalog | API sudah bisa, tampilannya belum ada |
| 11 | Ulasan tampil di profil pengguna | Ada di halaman Ulasan, belum di profil |

## D. Bukan bug aplikasi

API sempat mengembalikan I/O error karena Docker kehilangan akses ke drive `E:`. Restart Docker Desktop memperbaikinya.
