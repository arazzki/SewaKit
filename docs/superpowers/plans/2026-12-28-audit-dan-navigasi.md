# Perbaikan Audit dan Navigasi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Memisahkan Cara Kerja dari Beranda dan memperbaiki 13 temuan audit (A1 sampai A13).

**Architecture:** Backend hanya berubah di login, daftar, dan data titik COD. Di frontend, data kategori dan alat populer diambil dari API lewat satu hook bersama, sesi memakai fungsi pemulihan terpisah yang bisa dites, dan menu aktif murni mengikuti alamat halaman.

**Tech Stack:** Next.js 16.4.6, React 19, Tailwind 4, Laravel 13, PHPUnit, `node --test` bawaan Node.

**Spec:** `docs/superpowers/specs/2026-12-28-audit-dan-navigasi.md`

## Global Constraints

- Branch baru `fix/audit-navigasi` dari `origin/main` terbaru. Jangan commit di `main`.
- Tidak menambah dependensi.
- Teks antarmuka berbahasa Indonesia. Halaman baru memakai komponen yang ada (`PageHeader`, `Card`, `Button`, `SectionHeading`).
- Baca panduan terkait di `frontend/node_modules/next/dist/docs/` sebelum membuat `not-found.tsx`, `error.tsx`, dan `layout.tsx` (aturan `frontend/AGENTS.md`).
- Pesan commit tanpa baris atribusi. Folder `.archify/` tidak ikut di-commit.
- Laptop 16 GB: satu pekerjaan berat dalam satu waktu. Paling banyak satu browser, tidak bersamaan dengan build, dan tutup sesudahnya.
- Tes backend: `docker compose exec backend php artisan test`. Cek frontend: `npx tsc --noEmit`, `npm run lint`, `npm run build` di `frontend/`. Lint sudah punya temuan lama di `RentalSessionContext.tsx` dan `profile/page.tsx`; tidak boleh bertambah.

## Review Focus

1. Backend mati saat halaman dibuka: token tetap tersimpan, dan beranda tetap tampil dengan data contoh. (Tugas 2, 4)
2. Kategori yang dibuat admin dan belum punya ikon: tetap tampil dengan ikon umum. (Tugas 4)
3. Salah sandi berulang di satu akun: akun lain dari jaringan kampus yang sama tetap bisa masuk. (Tugas 1)
4. Barang lama dengan titik COD di luar daftar: tetap bisa disimpan dan difilter. (Tugas 3)
5. Semua notifikasi ditandai dibaca: titik merah hilang tanpa memuat ulang halaman. (Tugas 6)

---

### Task 1: Batas percobaan login dan email tanpa beda huruf besar

**Files:**
- Modify: `backend/app/Http/Controllers/Api/AuthController.php`, `backend/app/Providers/AppServiceProvider.php`, `backend/routes/api.php`
- Test: `backend/tests/Feature/LoginTest.php` (baru)

**Interfaces:**
- Produces: `POST /api/auth/login` dan `/register` menjawab 429 dengan `message` "Terlalu banyak percobaan. Coba lagi dalam satu menit."

- [ ] **Step 1: Tulis tes yang gagal**, pengguna dari `User::factory()` dengan sandi `password123`:
  - `test_login_mengabaikan_huruf_besar_di_email`: akun `ani@kampus.test`, login `Ani@Kampus.test` → 200.
  - `test_akun_lama_dengan_email_huruf_besar_tetap_bisa_masuk`: akun `Budi@Kampus.test`, login `budi@kampus.test` → 200.
  - `test_email_sama_beda_huruf_besar_tidak_bisa_didaftarkan_lagi`: akun `ani@kampus.test`, daftar `ANI@kampus.test` → 422 pada `email`.
  - `test_login_dibatasi_setelah_lima_kali_salah`: lima kali sandi salah → 422; keenam, walau sandinya benar → 429 dengan pesan di atas.
  - `test_batas_login_tidak_mengenai_akun_lain`: setelah akun A terkunci, akun B dari IP yang sama → 200.
- [ ] **Step 2: Jalankan** `docker compose exec backend php artisan test --filter=LoginTest`. Expected: FAIL (200 menjadi 422, dan tidak pernah 429).
- [ ] **Step 3: Implementasi.** Di `AppServiceProvider::boot`, buat `RateLimiter::for('login')`: 5 per menit, kunci `Str::lower(login).'|'.ip`; dan `RateLimiter::for('register')`: 10 per menit per IP. Keduanya memakai `response()` dengan pesan di atas. Pasang `throttle:login` dan `throttle:register`. Login mencari `whereRaw('LOWER(email) = ?')` atau `nim`. Daftar mengecilkan huruf dan memangkas spasi email sebelum validasi.
- [ ] **Step 4: Jalankan semua tes backend.** Expected: PASS, kecuali tes foto `ReviewTest` yang butuh GD dan memang tidak bisa jalan di container.
- [ ] **Step 5: Commit** `fix(backend): batasi percobaan login dan abaikan huruf besar di email`

### Task 2: Sesi tidak hilang saat server gagal

**Files:**
- Create: `frontend/src/lib/session.ts`, `frontend/tests/session.test.mjs`
- Modify: `frontend/src/lib/api.ts`, `frontend/src/context/RentalSessionContext.tsx`, `frontend/src/app/profile/page.tsx`, `frontend/package.json`

**Interfaces:**
- Produces: `restoreSession<T>(fetchMe: () => Promise<T>, wait: () => Promise<void>, attempts = 3): Promise<{ kind: "ok"; user: T } | { kind: "unauthorized" } | { kind: "unavailable" }>`, tanpa impor. Status dibaca dari `error.status`.
- Produces: `updateSession(patch: Partial<SessionUser>): void` di `useRentalSession()`.

- [ ] **Step 1: Tulis tes yang gagal** dengan `node:test`:
  - status 401 → `unauthorized`, `fetchMe` dipanggil 1 kali.
  - status 0 dua kali lalu berhasil → `ok`, dipanggil 3 kali.
  - status 500 terus → `unavailable`, dipanggil 3 kali.
- [ ] **Step 2: Tambah skrip** `"test": "node --test tests/"`, lalu `npm test`. Expected: FAIL, modul belum ada.
- [ ] **Step 3: Implementasi.** Jeda antar percobaan 2 detik. Token hanya dihapus pada `unauthorized`. Pada `unavailable`, token disimpan dan muncul toast "Server belum bisa dihubungi. Sesi Anda tetap tersimpan, coba muat ulang nanti." Di `api()`, jawaban sukses selain 204 yang bukan JSON melempar `ApiError('Server sedang bermasalah. Coba lagi nanti.', 502)`. Profil memanggil `updateSession({ name, phone })` setelah tersimpan.
- [ ] **Step 4: Jalankan** `npm test` dan `npx tsc --noEmit`. Expected: 3 tes PASS, tanpa galat tipe.
- [ ] **Step 5: Commit** `fix(frontend): sesi tetap tersimpan saat server gagal`

### Task 3: Satu daftar titik COD

**Files:**
- Create: `frontend/src/lib/cod.ts`, `backend/database/migrations/2026_12_28_100000_samakan_titik_cod_barang.php`
- Modify: `backend/database/data/catalog.json`, `backend/database/factories/ItemFactory.php`, `frontend/src/data/dummyItems.ts`, `lib/catalog.ts`, `lib/rentals.ts`, `ItemForm.tsx`, `CatalogView.tsx`, `rentals/request/page.tsx`
- Test: `backend/tests/Feature/CatalogTest.php`

**Interfaces:**
- Produces: `COD_POINTS: { short: string; label: string }[]` dan `COD_LABELS: string[]`. Ekspor lama `ITEM_COD_LOCATIONS` dan `COD_LOCATIONS` dihapus.

| short | label (disimpan ke database) | nama lama barang |
| :-- | :-- | :-- |
| Lobi TULT | Lobi Gedung TULT (Telkom University Landmark Tower) | Gedung Selaru (TULT) |
| Open Library | Perpustakaan Open Library (Gedung Manterawu Lt. 5) | Gedung Manterawu |
| Selasar GKU | Selasar Gedung Kuliah Umum (GKU / Tokong Nanas) | tidak ada |
| Student Center | Student Center / Area Sekre UKM | Student Center |

- [ ] **Step 1: Tulis tes yang gagal** `test_titik_cod_barang_contoh_memakai_nama_yang_sama_dengan_form_sewa`: setelah `CatalogSeeder`, semua `data.codLocations` dari `GET /api/catalog/filters` termasuk dalam empat label di atas.
- [ ] **Step 2: Jalankan** `--filter=CatalogTest`. Expected: FAIL, masih ada "Gedung Selaru (TULT)".
- [ ] **Step 3: Implementasi.** Migrasi mengganti nama lama menjadi label baru di `items.cod_location` saja; riwayat sewa dan serah terima tidak diubah; `down()` kosong. Filter katalog mengambil pilihan dari `/catalog/filters`, dan memakai `COD_LABELS` kalau gagal. `ItemForm` tetap menyertakan titik lama milik barang itu.
- [ ] **Step 4: Jalankan** semua tes backend, lalu `npx tsc --noEmit`. Expected: PASS. Sesuaikan tes lama yang menyebut nama lama.
- [ ] **Step 5: Commit** `fix: samakan titik COD barang dan sewa`

### Task 4: Beranda, menu, dan filter memakai data asli

**Files:**
- Create: `frontend/src/components/catalog/useCatalogOverview.ts`, `frontend/src/components/catalog/categoryIcon.ts`, `frontend/src/app/_components/HomeCatalog.tsx`
- Modify: `frontend/src/app/page.tsx`, `Navbar.tsx`, `CatalogView.tsx`, `ItemDetailView.tsx`, `lib/catalog.ts`

**Interfaces:**
- Consumes: `COD_POINTS` (Task 3), `getCatalogCategories()`, `searchCatalog()`.
- Produces: `useCatalogOverview(): { categories: CatalogCategory[]; total: number; popular: CatalogListItem[]; isLoading: boolean; isOffline: boolean }`. Satu permintaan dipakai bersama navbar dan beranda; permintaan yang gagal tidak disimpan. Saat gagal, isinya data contoh dan `isOffline` benar.
- Produces: `categoryIcon(slug: string): LucideIcon`, bawaan `Package`.

- [ ] **Step 1: Implementasi hook dan ikon.** `popular` = 8 barang urutan `recommended`. `total` = jumlah `itemCount`. Tipe slug kategori dari API menjadi `string`.
- [ ] **Step 2: Pakai di beranda.** Sorotan = `popular[0]`; bagian ini disembunyikan kalau katalog kosong. Label sorotan "Rekomendasi", dan status Tersedia mengikuti `unitsAvailable`. Saat memuat, tampilkan kerangka dengan tinggi yang sama supaya halaman tidak melompat.
- [ ] **Step 3: Pakai di navbar dan katalog.** Tab kategori dari API. `?category=` menerima slug apa pun; yang tidak dikenal menampilkan hasil kosong dengan tombol reset.
- [ ] **Step 4: Hapus** "Respon rata-rata < 25 Menit" dari detail barang.
- [ ] **Step 5: Verifikasi** `grep -rn "DUMMY_ITEMS" frontend/src/app/page.tsx frontend/src/components`. Expected: kosong. Lalu `npx tsc --noEmit` dan `npm run lint` tanpa temuan baru.
- [ ] **Step 6: Commit** `fix(frontend): beranda dan menu memakai data katalog asli`

### Task 5: Halaman Cara Kerja dan navigasi

**Files:**
- Create: `frontend/src/app/cara-kerja/page.tsx`
- Modify: `frontend/src/app/page.tsx`, `Navbar.tsx`, `BrandLogo.tsx`, `Footer.tsx`, `bantuan/page.tsx`

**Interfaces:**
- Consumes: `COD_POINTS` (Task 3).
- Produces: rute statis `/cara-kerja`, judul tab "Cara Kerja - SewaKit".

- [ ] **Step 1: Buat halaman.** Judul "Cara Kerja Sewa di SewaKit". Isinya:
  - **Kalau Anda menyewa:** Ajukan tanggal (jadwal ditahan 24 jam) → Bayar sewa dan deposit (batas 2 jam) → Ketemuan, cek kondisi, dan tunjukkan kode serah terima → Kembalikan alat, sisa deposit dikembalikan setelah dikurangi denda kalau ada.
  - **Kalau Anda menyewakan:** Pasang barang → Setujui atau tolak dalam 24 jam → Masukkan kode serah terima dari penyewa → Isi checklist pengembalian, uang sewa masuk ke saldo dan bisa ditarik.
  - **Titik COD:** keempat `COD_POINTS`.
  - Tombol "Cari Alat" ke `/catalog` dan "Lihat Aturan Lengkap" ke `/bantuan`.
- [ ] **Step 2: Bersihkan beranda.** Hapus bagian `#cara-kerja`, `HOW_IT_WORKS_STEPS`, dan `WORKSPACE_SHORTCUTS`. Tautan "Panduan COD" di beranda menuju `/cara-kerja`.
- [ ] **Step 3: Rapikan navbar** sesuai bagian B laporan audit. Hapus `homeSection`, pendengar scroll, `handleCaraKerjaClick`, dan event `sewakit:scrolltop`. Aktif = `pathname === "/cara-kerja"`. Teks menu diberi `whitespace-nowrap`. Kotak cari mulai `xl`, dan di bawahnya ada di menu HP. Tambah Cara Kerja di menu akun mahasiswa dan menu HP mahasiswa. Hapus "Beranda" dari menu desktop moderator.
- [ ] **Step 4: Arahkan** tautan footer dan Bantuan ke `/cara-kerja`.
- [ ] **Step 5: Verifikasi** `grep -rnE "#cara-kerja|homeSection|sewakit:scrolltop" frontend/src`. Expected: kosong. `npx tsc --noEmit` tanpa galat.
- [ ] **Step 6: Commit** `feat(frontend): pisahkan Cara Kerja dari Beranda`

### Task 6: Titik merah notifikasi

**Files:**
- Create: `frontend/src/lib/notifications.ts`
- Modify: `Navbar.tsx`, `notifications/page.tsx`

**Interfaces:**
- Produces: `fetchUnreadCount(): Promise<number>` dari `GET /notifications/unread-count`; `UNREAD_CHANGED = "sewakit:unread-changed"`; `announceUnread(count: number): void`.

- [ ] **Step 1: Implementasi.** Navbar mengambil jumlah saat pindah halaman dan saat berganti akun, serta mendengar `UNREAD_CHANGED`. Halaman notifikasi memanggil `announceUnread` setiap `unreadCount` berubah. Tombol lonceng diberi `aria-label` "Notifikasi, N belum dibaca". Angka di Panel Pemilik tetap menghitung permohonan masuk. Setelah logout, keduanya kembali 0.
- [ ] **Step 2: Verifikasi** `npx tsc --noEmit` tanpa galat. Perilakunya dicek di Task 8.
- [ ] **Step 3: Commit** `fix(frontend): lonceng mengikuti notifikasi belum dibaca`

### Task 7: Halaman galat, judul tab, dan label form

**Files:**
- Create: `frontend/src/app/not-found.tsx`, `frontend/src/app/error.tsx`, dan `layout.tsx` berisi `metadata` untuk rute yang halamannya komponen client dan belum punya judul
- Modify: `login/page.tsx`, `register/page.tsx`

- [ ] **Step 1: Halaman galat.** 404: "Halaman tidak ditemukan", tombol ke Beranda dan Katalog. Galat: "Ada yang bermasalah", tombol "Coba Lagi" dan Beranda.
- [ ] **Step 2: Judul tab** berpola "Nama Halaman - SewaKit": Masuk, Daftar, Profil, Notifikasi, Ulasan, Ajukan Sewa, Pembatalan Sewa, Detail Pesanan, Pembayaran, Deposit dan Denda, Permohonan Masuk, Barang Saya, Dompet, Dashboard Moderator, Kategori Alat, Penarikan Dana.
- [ ] **Step 3: Label form.** Tiap label login dan daftar punya `htmlFor` yang cocok dengan `id`, dan kolom punya `autoComplete` yang sesuai (`username`, `current-password`, `new-password`, `name`, `email`, `tel`).
- [ ] **Step 4: Email biasa (permintaan pemilik proyek).** Login dan daftar memakai "Email", bukan "Email Kampus", dengan contoh `nama@email.com`. Semua email valid diterima. Teks lain yang mewajibkan email kampus ikut diganti. NIM tetap diminta saat daftar.
- [ ] **Step 5: Verifikasi** `npm run build`. Expected: sukses, `/cara-kerja` dan `/_not-found` ada di daftar rute.
- [ ] **Step 6: Commit** `fix(frontend): halaman galat, judul tab, dan label form`

### Task 8: Pengecekan akhir di browser

**Files:** tidak ada, kecuali perbaikan dari temuan.

- [ ] **Step 1: Jalankan** backend Docker, migrasi, dan hasil build frontend.
- [ ] **Step 2: Buka semua halaman dengan satu browser**, bergantian sebagai tamu, penyewa, pemilik, dan admin, lebar 1280 dan 375 px. Expected: tanpa galat console, tanpa HTTP 500, tidak melebar ke samping, dan semua judul tab berbeda.
- [ ] **Step 3: Cek khusus:**
  - Di 1024, 1280, dan 1440 px, menu satu baris dan tidak bertabrakan untuk tiap peran.
  - Hanya satu menu yang aktif di `/` dan `/cara-kerja`, termasuk setelah scroll.
  - Kategori baru dari admin muncul di menu, beranda, dan katalog setelah halaman dimuat ulang. Hapus lagi sesudahnya.
  - Backend dihentikan, halaman dimuat ulang, backend dinyalakan, dimuat ulang lagi: pengguna masih masuk.
  - Barang yang titik COD-nya di luar daftar (ubah satu baris di database uji) tetap muncul di filter katalog dan bisa disimpan dari form pemilik. Kembalikan sesudahnya.
  - "Tandai Semua Dibaca" menghilangkan titik merah tanpa memuat ulang.
- [ ] **Step 4: Tutup** browser dan Docker, lalu pastikan tidak ada proses tersisa.
- [ ] **Step 5: Commit** perbaikan dari temuan, kalau ada.
