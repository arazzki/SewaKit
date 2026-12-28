# Teks dan Warna Aksi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Teks SewaKit sedikit lebih besar dan lebih singkat, terutama navigasi, dan tombol setuju/tolak langsung bisa dibedakan.

**Architecture:** Ukuran dan warna diubah di token `globals.css`, jadi semua halaman ikut tanpa mengedit 388 tempat. Arti warna dipusatkan di varian `Button`; tombol keputusan yang masih ditulis manual dipindah ke `Button`. Satu tes Node membaca file sumber dan menjaga kontras serta ukuran terkecil.

**Tech Stack:** Next.js 16.4.6, Tailwind CSS 4, `node --test`

**Spec:** `docs/superpowers/specs/2026-12-28-teks-dan-warna-aksi.md`

## Global Constraints

- Ukuran: `text-2xs` 12px, `text-xs` 13px, `text-sm` 15px, `text-base` 17px, `text-nav` 14px.
- Warna baru: `confirm` `#1f7a4d`, `confirm-hover` `#186340`. Warna merek `accent` tidak berubah.
- Kontras tulisan minimal 4,5; garis tombol minimal 3; tombol nonaktif ikut aturan ini.
- Backend tidak berubah. Isi tulisan hanya berubah sesuai tabel di spec.
- Nominal, batas waktu, aturan denda dan refund, pesan error, dan info privasi tidak boleh hilang.
- Laptop ringan: satu browser saja, tidak bersamaan dengan build.
- Pesan commit tanpa baris atribusi. Jangan commit `.archify/`.

## Review Focus

- Nama atau label panjang di navigasi ("Penarikan Dana" di menu moderator, 1024px): tetap satu baris, tidak menabrak kotak cari. (Task 2)
- Tombol berdampingan di HP 390px ("Setujui Pemeriksaan & Selesaikan Sewa"): turun baris, tulisannya tidak terpotong. (Task 4)
- Tombol nonaktif: tulisannya tetap terbaca dan jelas tidak bisa diklik. (Task 3)
- Kartu katalog dan badge "TERSEDIA (2)" dengan teks lebih besar: badge tidak menabrak rating. (Task 1)
- Tombol sedang memproses: tidak bisa diklik dua kali setelah dipindah ke `Button`. (Task 4)

---

### Task 1: Skala teks

**Files:**
- Modify: `frontend/src/app/globals.css` (blok `@theme`)
- Modify: `frontend/src/components/ui/badge.tsx`, `expand-details.tsx`, `glide-pill-tabs.tsx`, `info-hover-card.tsx`, `expandable-card.tsx`; `frontend/src/app/handover/_components/ChecklistPhotos.tsx`
- Test: `frontend/tests/theme.test.mjs`

**Interfaces:**
- Produces: kelas `text-2xs` dan `text-nav`; fungsi `token(name: string): string` di `theme.test.mjs`, mengembalikan nilai `--name` dari `globals.css`

- [ ] **Step 1: Tulis tes yang gagal**

```js
test("skala teks", () => {
  assert.deepEqual(
    ["text-2xs", "text-xs", "text-sm", "text-base", "text-nav"].map(token),
    ["0.75rem", "0.8125rem", "0.9375rem", "1.0625rem", "0.875rem"],
  );
});

test("tidak ada teks di bawah 12px", () => {
  // tsxFiles(): semua .tsx di src. Cocokkan /text-\[(\d+(?:\.\d+)?)px\]/ dan kumpulkan yang < 12.
  assert.deepEqual(tinyTexts, []);
});
```

- [ ] **Step 2: Jalankan** `npm test` di `frontend`. Expected: 2 tes baru gagal, 3 tes lama lulus.
- [ ] **Step 3: Tambah lima token** di `@theme`, masing-masing dengan `--line-height`: `2xs` 1.35, `xs` 1.4, `sm` 1.45, `base` 1.5, `nav` 1.4.
- [ ] **Step 4: Ganti** `text-[10px]` dan `text-[11px]` menjadi `text-2xs`, dan `sm:text-[15px]` menjadi `sm:text-sm`. Di `Badge`, `tracking-wider` menjadi `tracking-wide`.
- [ ] **Step 5: Jalankan** `npm test`. Expected: 5 lulus.
- [ ] **Step 6: Build dan lihat** `/`, `/catalog`, `/login`, `/owner/wallet` di 390px dan 1440px. Expected: `document.documentElement.scrollWidth <= innerWidth`, badge kartu katalog tidak menabrak rating.
- [ ] **Step 7: Commit** `style(frontend): besarkan skala teks`

### Task 2: Navigasi

**Files:**
- Modify: `frontend/src/components/Navbar.tsx`

**Interfaces:**
- Consumes: `text-nav`, `text-2xs` dari Task 1

- [ ] **Step 1: Item bar atas** (baris 251, 513, 544, 644, 667, 742, 795 dan tombol akun 868): `text-xs` menjadi `text-xs xl:text-nav`.
- [ ] **Step 2: Isi menu** Katalog, Sewaan Saya, Panel Pemilik, dan akun: nama item menjadi `text-nav`; judul kelompok dan keterangan tetap `text-xs`. Lebar menu Katalog `w-[30rem]` menjadi `w-[34rem]`, menu akun `w-64` menjadi `w-72`.
- [ ] **Step 3: Menu HP**: setiap tautan `text-xs` menjadi `text-nav`; judul kelompok tetap `text-xs`. Kotak cari memakai `text-nav`.
- [ ] **Step 4: Build dan ukur** untuk tamu, mahasiswa, dan moderator di 1024, 1280, dan 1440px. Expected: tinggi setiap item nav sama (satu baris), tidak ada item yang kotaknya beririsan dengan kotak cari, `scrollWidth <= innerWidth`. Kalau moderator tidak muat di 1280px, kotak cari untuk moderator baru muncul di `2xl`.
- [ ] **Step 5: Commit** `style(frontend): besarkan teks navigasi`

### Task 3: Arti warna di `Button`

**Files:**
- Modify: `frontend/src/app/globals.css`, `frontend/src/components/ui/button.tsx`
- Test: `frontend/tests/theme.test.mjs`

**Interfaces:**
- Consumes: `token(name)` dari Task 1
- Produces: varian `forest`, `danger`, `danger-solid`, `default` dengan tampilan sesuai spec; token `color-confirm`, `color-confirm-hover`

- [ ] **Step 1: Tulis tes yang gagal.** `contrast(a: string, b: string): number` memakai rumus WCAG 2.

```js
test("warna tombol cukup kontras", () => {
  const pairs = [
    ["color-surface", "color-confirm", 4.5],
    ["color-surface", "color-confirm-hover", 4.5],
    ["color-surface", "color-danger", 4.5],
    ["color-canvas", "color-ink-muted", 4.5],
    ["color-ink-subtle", "color-surface-strong", 4.5],
    ["color-danger", "color-canvas", 3],
    ["color-confirm", "color-ink", 3],
  ];
  for (const [a, b, min] of pairs) assert.ok(contrast(token(a), token(b)) >= min, `${a} / ${b}`);
});

test("tombol netral tidak berubah merah saat disorot", () => {
  const source = readFileSync("src/components/ui/button.tsx", "utf8");
  assert.doesNotMatch(source, /bg-ink text-canvas[^"]*hover:bg-accent/);
  assert.doesNotMatch(source, /disabled:opacity-50/);
});
```

- [ ] **Step 2: Jalankan** `npm test`. Expected: 2 tes baru gagal.
- [ ] **Step 3: Tambah token** `--color-confirm: #1f7a4d` dan `--color-confirm-hover: #186340`.
- [ ] **Step 4: Ubah varian:** `default` dan `primary` disorot menjadi `ink-muted`; `forest` memakai `confirm`; `danger` menjadi latar `surface`, garis `danger`, tulisan `danger`, disorot menjadi merah penuh. Nonaktif untuk semua varian: latar `surface-strong`, garis `hairline`, tulisan `ink-subtle`, tanpa bayangan, tanpa `opacity`.
- [ ] **Step 5: Jalankan** `npm test`. Expected: 7 lulus.
- [ ] **Step 6: Commit** `style(frontend): bedakan warna setuju, tolak, dan netral`

### Task 4: Terapkan ke semua tombol keputusan

**Files (Modify, semua di `frontend/src/app`):**
- `owner/requests/page.tsx`, `disputes/_components/DisputeQueue.tsx`, `disputes/_components/MyDeposits.tsx`, `admin/withdrawals/_components/WithdrawalQueue.tsx`, `handover/_components/StagePanels.tsx`, `rentals/cancellation/_components/CancelForm.tsx`, `rentals/cancellation/_components/NoShowForm.tsx`, `payments/page.tsx`, `payments/_components/PaymentDetail.tsx`, `rentals/request/page.tsx`, `rentals/[id]/RentalDetailClient.tsx`, `reviews/page.tsx`
- Modify juga: file lain di `frontend/src` yang disebut tes Step 1 (hanya warna sorot)
- Test: `frontend/tests/theme.test.mjs`

**Interfaces:**
- Consumes: varian `Button` dari Task 3

- [ ] **Step 1: Tulis tes yang gagal**

```js
test("merah merek tidak dipakai untuk tombol di halaman", () => {
  // filesMatching(dir, pola): nama file .tsx di dir yang isinya cocok.
  // Merah merek hanya untuk ajakan "Daftar" di components/Navbar.tsx.
  assert.deepEqual(filesMatching("src/app", /variant="accent"|\bbg-accent px-/), []);
  assert.deepEqual(filesMatching("src", /\bbg-ink\b[^"'`]*(?<!group-)hover:bg-accent\b/), []);
});
```

- [ ] **Step 2: Jalankan** `npm test`. Expected: gagal dan menyebut file di atas.
- [ ] **Step 3: Ganti varian:**

| Tombol | Varian | Ikon |
|---|---|---|
| Konfirmasi Tolak (`owner/requests`) | `danger-solid` | `X` |
| Sudah Ditransfer, Ya sudah ditransfer | `forest` | `Check` |
| Tolak, Tolak penarikan | `danger`, `danger-solid` | `X` |
| Setuju & Selesaikan | `forest` | `Check` |
| Ajukan Keberatan | `danger` | `X` |
| Simpan Keputusan | `default` | tidak ada |
| Semua tombol Bayar | `default` | tetap |
| Hapus foto ulasan | `danger-solid` | tetap |

- [ ] **Step 4: Pindahkan `<button>` manual ke `Button`** dengan `disabled` dan ikon memuat yang sama: Setujui Pemeriksaan (`forest`, `Check`), Ajukan Sengketa Pemeriksaan (`danger`, `X`), Eskalasi Sengketa (`danger-solid`), Batal (`outline`), Konfirmasi Pembatalan dan Kirim Laporan tidak hadir (`danger-solid`, `size="lg"`, lebar penuh). Dua tombol berdampingan di `StagePanels` memakai `h-auto min-h-11 whitespace-normal`.
- [ ] **Step 5: Tombol hitam manual lain** di `src` (katalog, serah terima, notifikasi, pembatalan, `expandable-card`): `hover:bg-accent` menjadi `hover:bg-ink-muted`, dan `hover:border-accent` di elemen yang sama menjadi `hover:border-ink-muted`.
- [ ] **Step 6: Jalankan** `npm test`, `npx tsc --noEmit`, `npx eslint src`. Expected: 8 lulus; tsc bersih; lint hanya 2 error lama (`RentalSessionContext.tsx`, `profile/page.tsx`).
- [ ] **Step 7: Commit** `style(frontend): seragamkan tombol keputusan`

### Task 5: Sederhanakan teks

**Files:**
- Modify: `frontend/src/components/Footer.tsx`, `PageHeader.tsx`, `Navbar.tsx`, `ui/accordion.tsx`
- Modify: semua `page.tsx` yang memakai `PageHeader`; `app/page.tsx`, `app/bantuan/page.tsx`, `app/cara-kerja/page.tsx`, `app/_components/HomeCatalog.tsx`, `app/catalog/_components/ItemCard.tsx`, `ItemBookingInteractive.tsx`, `app/handover/_components/StagePanels.tsx` (semua di `frontend/src`)
- Test: `frontend/tests/copy.test.mjs`

**Interfaces:**
- Produces: `PageHeader({ title, description?, actions? })`, tanpa `eyebrow`; `Accordion` dengan `items` wajib

- [ ] **Step 1: Tulis tes yang gagal** (`read(path)` membaca berkas di `src`)

```js
test("footer hanya berisi info penting", () => {
  const footer = read("components/Footer.tsx");
  assert.doesNotMatch(footer, /COD:|rekening bersama/);
  assert.equal(footer.match(/href="/g).length, 5);
});

test("jawaban bantuan dan langkah cara kerja singkat", () => {
  assert.deepEqual(longerThan("app/bantuan/page.tsx", /content:\s*"([^"]+)"/g, 110), []);
  assert.deepEqual(longerThan("app/cara-kerja/page.tsx", /detail:\s*"([^"]+)"/g, 80), []);
});

test("tidak ada janji deposit kembali 100%", () => {
  assert.deepEqual(filesMatching("src", /100%.{0,40}(alat|barang)|[Dd]eposit[^"]{0,60}100%/), []);
});
```

- [ ] **Step 2: Jalankan** `npm test`. Expected: 3 tes baru gagal.
- [ ] **Step 3: Ganti teks** persis sesuai tabel di spec. Hapus prop `eyebrow` dari `PageHeader` dan semua pemakainya; `SectionHeading` di Cara Kerja memakai judulnya saja. Hapus `SEWAKIT_ACCORDION_ITEMS`. Footer: tautan "Katalog" `/catalog`, "Cara Kerja" `/cara-kerja`, "Sewakan Alat" `/owner/items`, "Ulasan" `/reviews`, "Bantuan" `/bantuan`.
- [ ] **Step 4: Cocokkan aturan dengan kode** sebelum memendekkan FAQ: refund di `CancelForm.tsx` dan `NO_SHOW_WAIT_MINUTES`. Jawaban singkat tetap menyebut 24 jam, 2 jam, 12 jam, dan 30 menit kalau pertanyaannya soal itu.
- [ ] **Step 5: Jalankan** `npm test`, `npx tsc --noEmit`, `npx eslint src`. Expected: 11 lulus, tsc bersih, lint hanya 2 error lama.
- [ ] **Step 6: Commit** `style(frontend): singkatkan teks dan footer`

### Task 6: Audit akhir di browser

**Files:** perbaikan kecil di file yang bermasalah saja.

- [ ] **Step 1: Build**, nyalakan web dan backend mode demo.
- [ ] **Step 2: Ukur kontras semua teks** dari gambar layar untuk tamu, penyewa, pemilik, dan admin di 1440px dan 390px, dengan satu Chrome. Expected: tidak ada teks di bawah 4,5 (3 untuk teks besar), kecuali teks yang sedang tertutup menu atau navbar.
- [ ] **Step 3: Cek geser samping dan teks terpotong** di halaman yang sama. Expected: `scrollWidth <= innerWidth` di semua halaman, tidak ada tombol yang `scrollWidth`-nya melebihi `clientWidth`.
- [ ] **Step 4: Coba alurnya** dengan data tes: tolak satu pengajuan, setujui satu pengajuan, buka konfirmasi tarik dana dan tombol tolak penarikan. Expected: hijau untuk setuju, merah untuk tolak, "Batal" abu, tombol mati saat memproses. Hapus data tes sesudahnya.
- [ ] **Step 5: Tutup Chrome tes** dan pastikan tidak ada proses tersisa. Commit perbaikan bila ada.
