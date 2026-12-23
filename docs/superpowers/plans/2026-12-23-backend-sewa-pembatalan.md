# Backend Sewa & Pembatalan (Fitur 7 & 8) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** REST API untuk mengajukan, menyetujui, menolak, membatalkan, dan melaporkan no-show sewa, termasuk pembatalan otomatis saat batas waktu lewat.

**Architecture:** Satu tabel `rentals` menjadi sumber kebenaran status sewa. Semua perubahan status lewat `RentalTransition`, yang mengunci baris, memeriksa status asal, lalu mengirim event `RentalStatusChanged`. Fitur lain terhubung lewat event dan service itu, bukan dengan mengubah tabel langsung. Data barang dibaca lewat kontrak `ItemDirectory` karena tabel barang (fitur 3) belum ada.

**Tech Stack:** Laravel 13, PHP 8.3, PostgreSQL 16 (tes: SQLite in-memory), PHPUnit 12.

**Spec:** `Laporan_Rancangan_Aplikasi_SewaKit.pdf` (alur langkah 1–4, fitur 7 & 8), `SAVE.md` bagian 7, 8, dan 6; perilaku rinci dari `frontend/src/app/rentals/` dan `frontend/src/app/owner/requests/page.tsx`.

**Branch:** `feat/backend-sewa-pembatalan` (dari `main` `d007af0`).

## Keputusan yang perlu Anda konfirmasi

Dokumen tidak menjawab hal-hal ini. Plan memakai nilai di kolom kedua; mengubahnya hanya menyentuh task yang disebut.

| Pertanyaan | Dipakai di plan | Task |
|---|---|---|
| Penyewa batal **12–24 jam** sebelum COD? Dokumen hanya mengatur > 24 jam (100%) dan < 12 jam (potong 50%). | Refund 100%. Potongan hanya jika kurang dari 12 jam. | 4 |
| Batas bayar 2 jam jatuh **setelah** waktu COD? | Batas bayar = yang lebih dulu antara 2 jam dan waktu COD. | 3 |
| Batal **setelah** waktu COD lewat? | Ditolak, harus lewat laporan no-show. Kalau tidak, penyewa yang tidak datang bisa menghindari aturan no-show. | 4 |
| Laporan no-show langsung berlaku atau menunggu persetujuan? | Langsung berlaku dengan bukti foto, sama seperti frontend. | 5 |

## Global Constraints

- Hold pengajuan: **24 jam**. Batas bayar setelah disetujui: **2 jam**.
- Batal sebelum bayar: tanpa biaya. No-show baru bisa dilaporkan **≥ 30 menit** setelah waktu COD, dan foto wajib.
- Uang disimpan sebagai integer rupiah. Harga dan deposit selalu dari `ItemDirectory`, tidak pernah dari request.
- Tanggal dan jam dari klien adalah WIB (`Asia/Jakarta`); disimpan dalam UTC sesuai `config/app.php`.
- `total_days` inklusif: `end - start + 1`.
- Nilai status memakai string yang sudah dipakai frontend. Pesan API berbahasa Indonesia.
- Route terproteksi memakai middleware `auth` (sama dengan branch Alwan), bukan `auth:sanctum`, sampai Azriel menetapkan guard.
- Filter kolom tanggal memakai `whereDate`, karena SQLite menyimpan cast `date` dengan jam.
- Jangan mengubah tabel atau file milik fitur lain. Di `routes/api.php` ubah hanya blok "Fitur 7 & 8".

## Review Focus

1. Dua penyewa mengajukan tanggal yang sama bersamaan: hanya satu yang berhasil (Task 2).
2. Webhook pembayaran datang setelah pesanan batal otomatis: status tidak berubah menjadi lunas, pemanggil mendapat error agar bisa refund (Task 3).
3. Webhook yang sama dikirim dua kali: panggilan kedua tidak error dan tidak mengirim event lagi (Task 3).
4. Scheduler mati atau terlambat: hold yang sudah lewat tidak lagi memblokir jadwal dan tidak bisa disetujui (Task 2 dan 3).
5. Mahasiswa lain menebak ID sewa: mendapat 404, tanpa data kontak (Task 2).

## Struktur File

Semua path relatif terhadap `backend/`.

| File | Tanggung jawab |
|---|---|
| `app/Enums/RentalStatus.php` | Daftar status dan status yang memblokir jadwal |
| `app/Models/Rental.php`, migration, `RentalFactory` | Data sewa |
| `app/Contracts/ItemDirectory.php`, `app/Data/ItemInfo.php` | Jembatan ke barang (fitur 3) |
| `app/Services/RentalTransition.php` | Satu-satunya pengubah status |
| `app/Services/RentalBookingService.php` | Fitur 7: ajukan, setujui, tolak, lunas |
| `app/Services/RefundPolicy.php` | Hitungan refund, tanpa database |
| `app/Services/RentalCancellationService.php` | Fitur 8: batal, no-show, batal otomatis |
| `app/Http/Controllers/RentalController.php`, `RentalCancellationController.php` | HTTP fitur 7 dan fitur 8 |
| `app/Policies/RentalPolicy.php`, `app/Http/Resources/RentalResource.php` | Hak akses dan bentuk JSON |

## Alur Status

```text
MENUNGGU_PERSETUJUAN ──setuju──> DISETUJUI_MENUNGGU_BAYAR ──lunas──> SIAP_COD ──> (fitur 6) DISEWA ...
   ├─ tolak ──> DITOLAK             ├─ batal ──> DIBATALKAN_MANUAL     ├─ batal ──> DIBATALKAN_MANUAL
   ├─ batal ──> DIBATALKAN_MANUAL   └─ 2 jam ──> BATAL_OTOMATIS_SISTEM └─ no-show ──> BATAL_NO_SHOW
   └─ 24 jam ──> BATAL_OTOMATIS_SISTEM
```

---

### Task 0: Siapkan lingkungan tes

`backend/vendor` saat ini tidak lengkap (`vendor/autoload.php` tidak ada) dan Composer belum terpasang. PHP 8.3 lokal sudah punya ekstensi yang dibutuhkan untuk tes SQLite.

- [ ] **Step 1:** Nyalakan Docker Desktop, lalu dari root repo jalankan `docker run --rm -v "${PWD}/backend:/app" -w /app composer:2 install`
- [ ] **Step 2:** Dari `backend/`, jalankan `php artisan test`. Expected: 2 tes bawaan PASS. Jika gagal, selesaikan dulu sebelum Task 1.

---

### Task 1: Tabel, status, dan kontrak barang

Push task ini lebih dulu: Fiqri, Alwan, dan Rayvan membutuhkan tabelnya.

**Files:**
- Create: `app/Enums/RentalStatus.php`, `app/Models/Rental.php`, `database/migrations/2026_12_23_100000_create_rentals_table.php`, `database/factories/RentalFactory.php`
- Create: `app/Contracts/ItemDirectory.php`, `app/Data/ItemInfo.php`, `app/Services/DummyItemDirectory.php`, `app/Services/EmptyItemDirectory.php`
- Modify: `app/Providers/AppServiceProvider.php`
- Test: `tests/Feature/RentalModelTest.php`

**Interfaces — Produces:**
- `enum RentalStatus: string` dengan nilai sama dengan nama case: `MENUNGGU_PERSETUJUAN`, `DISETUJUI_MENUNGGU_BAYAR`, `SIAP_COD`, `DISEWA`, `MENUNGGU_KONFIRMASI_PENGEMBALIAN`, `SELESAI`, `SENGKETA`, `DITOLAK`, `DIBATALKAN_MANUAL`, `BATAL_OTOMATIS_SISTEM`, `BATAL_NO_SHOW`
- `Rental::scopeBlocking(Builder $q): void`, `Rental::scopeOverlapping(Builder $q, int $itemId, string $start, string $end): void`, relasi `owner()` dan `renter()` ke `User`
- `ItemDirectory::find(int $itemId): ?ItemInfo`
- `final readonly class ItemInfo(int $id, int $ownerId, string $name, int $pricePerDay, int $depositAmount)`

**Kolom `rentals`:**

| Kolom | Tipe |
|---|---|
| `id` | bigint |
| `item_id` | unsignedBigInteger, index, **tanpa FK** sampai tabel barang ada |
| `item_name` | string (salinan saat pengajuan) |
| `owner_id`, `renter_id` | FK ke `users`, `restrictOnDelete` |
| `start_date`, `end_date` | date |
| `total_days` | unsignedInteger |
| `rental_cost`, `deposit_amount` | unsignedBigInteger |
| `cod_location` | string |
| `cod_at` | timestamp |
| `purpose_note` | text |
| `status` | string(40), index |
| `hold_expires_at` | timestamp |
| `payment_expires_at`, `paid_at`, `cancelled_at` | timestamp nullable |
| `reject_reason`, `cancel_reason` | text nullable |
| `cancelled_by` | string(10) nullable: `RENTER`, `OWNER`, `SYSTEM` |
| `no_show_party` | string(10) nullable: `RENTER`, `OWNER` |
| `no_show_photo_path` | string nullable |
| `refund_amount`, `owner_compensation` | unsignedBigInteger nullable |
| `timestamps` | |

- [ ] **Step 1: Tulis tes yang gagal**

```php
public function test_overlap_is_inclusive_on_both_ends(): void
{
    Rental::factory()->create(['item_id' => 7, 'start_date' => '2027-01-10', 'end_date' => '2027-01-12']);

    $overlaps = fn (string $s, string $e, int $item = 7) => Rental::overlapping($item, $s, $e)->exists();

    $this->assertTrue($overlaps('2027-01-12', '2027-01-14'));
    $this->assertTrue($overlaps('2027-01-08', '2027-01-10'));
    $this->assertFalse($overlaps('2027-01-13', '2027-01-14'));
    $this->assertFalse($overlaps('2027-01-10', '2027-01-12', item: 8));
}

public function test_only_live_rentals_block_the_schedule(): void
{
    $blocks = fn (array $attr) => Rental::blocking()->whereKey(Rental::factory()->create($attr)->id)->exists();

    $this->assertTrue($blocks(['status' => 'MENUNGGU_PERSETUJUAN', 'hold_expires_at' => now()->addMinute()]));
    $this->assertFalse($blocks(['status' => 'MENUNGGU_PERSETUJUAN', 'hold_expires_at' => now()->subMinute()]));
    $this->assertTrue($blocks(['status' => 'DISETUJUI_MENUNGGU_BAYAR', 'payment_expires_at' => now()->addMinute()]));
    $this->assertFalse($blocks(['status' => 'DISETUJUI_MENUNGGU_BAYAR', 'payment_expires_at' => now()->subMinute()]));
    foreach (['SIAP_COD', 'DISEWA', 'MENUNGGU_KONFIRMASI_PENGEMBALIAN', 'SENGKETA'] as $status) {
        $this->assertTrue($blocks(['status' => $status]), $status);
    }
    foreach (['SELESAI', 'DITOLAK', 'DIBATALKAN_MANUAL', 'BATAL_OTOMATIS_SISTEM', 'BATAL_NO_SHOW'] as $status) {
        $this->assertFalse($blocks(['status' => $status]), $status);
    }
}
```

- [ ] **Step 2:** `php artisan test --filter=RentalModelTest`. Expected: FAIL, class `Rental` tidak ditemukan.
- [ ] **Step 3:** Buat migration, enum, model (cast status ke enum, tanggal ke `date`, waktu ke `datetime`), dan factory. Default factory: `MENUNGGU_PERSETUJUAN`, hold 24 jam ke depan, mulai 7 hari lagi selama 2 hari, `rental_cost` 100000, `deposit_amount` 200000.
- [ ] **Step 4:** Buat kontrak barang. Bind seperti pola Alwan: `DummyItemDirectory` saat `environment('local')`, selain itu `EmptyItemDirectory` (selalu `null`). Dummy berisi barang ID 1–3 milik user `pemilik@sewakit.test`, dan mengembalikan `null` jika user itu belum ada.
- [ ] **Step 5:** `php artisan test --filter=RentalModelTest`. Expected: PASS.
- [ ] **Step 6:** `git add` file task ini, lalu `git commit -m "feat(backend): tabel rentals dan kontrak data barang"`

---

### Task 2: Mengajukan dan melihat sewa

**Files:**
- Create: `app/Services/RentalBookingService.php`, `app/Services/RentalTransition.php`, `app/Events/RentalStatusChanged.php`, `app/Exceptions/RentalConflictException.php`
- Create: `app/Http/Controllers/RentalController.php`, `app/Http/Requests/StoreRentalRequest.php`, `app/Http/Resources/RentalResource.php`, `app/Policies/RentalPolicy.php`
- Modify: `routes/api.php` (blok Fitur 7 & 8)
- Test: `tests/Feature/RentalRequestTest.php`

**Interfaces:**
- Consumes: semua dari Task 1.
- Produces:
  - `RentalBookingService::request(User $renter, ItemInfo $item, string $startDate, string $endDate, CarbonImmutable $codAt, string $codLocation, string $purposeNote): Rental`
  - `RentalTransition::apply(int $rentalId, array $allowedFrom, Closure $changes): Rental`. `$changes` menerima `Rental` yang sudah dikunci dan mengembalikan atribut baru.
  - `RentalStatusChanged(Rental $rental, ?RentalStatus $from)`, implements `ShouldDispatchAfterCommit`. `$from` bernilai `null` untuk pengajuan baru.
  - `RentalConflictException(string $message)`, dirender sebagai 409 `{"message": ...}`

**Endpoint:**

| Method | Path di bawah `/api/rentals` | Akses |
|---|---|---|
| POST | `/` | login |
| GET | `/?role=renter\|owner` | login; default `renter`, terbaru dulu, paginate 15 |
| GET | `/{rental}` | penyewa atau pemilik; selain itu 404 |
| GET | `/availability?item_id=` | publik; daftar `{start_date, end_date, status}` yang memblokir |

Body POST: `item_id`, `start_date` dan `end_date` (`Y-m-d`), `cod_time` (`H:i`), `cod_location` (max 255), `purpose_note` (wajib, max 1000). `cod_at` = `start_date` + `cod_time` dalam WIB.

`RentalResource` berisi kolom tabel kecuali `no_show_photo_path`, waktu dalam ISO 8601, dan `contact`: `null` kecuali statusnya `SIAP_COD`, `DISEWA`, `MENUNGGU_KONFIRMASI_PENGEMBALIAN`, `SENGKETA`, atau `SELESAI`. Pada status itu berisi `{owner: {name, email, phone}, renter: {...}}`. `phone` boleh `null` karena kolomnya menunggu fitur 1.

- [ ] **Step 1: Tulis tes yang gagal.** Di `setUp`, bekukan waktu dengan `travelTo('2027-01-04 03:00:00')` (10.00 WIB) dan bind `ItemDirectory` tiruan: barang 7 milik `$this->owner`, Rp50.000/hari, deposit Rp200.000. Helper `payload(array $override = [])`: barang 7, 10–12 Jan 2027, COD 13:00.

| Tes | Assertion |
|---|---|
| `test_guest_cannot_request` | 401 |
| `test_request_holds_schedule_for_24_hours` | 201; status `MENUNGGU_PERSETUJUAN`; `total_days` 3; `rental_cost` 150000; `deposit_amount` 200000; `hold_expires_at` = now + 24 jam; `cod_at` = `2027-01-10 06:00:00` UTC; event terkirim dengan `from` null |
| `test_client_price_is_ignored` | kirim `rental_cost: 1`, tersimpan 150000 |
| `test_overlapping_request_is_rejected` | pengajuan kedua 12–13 Jan oleh penyewa lain: 409, jumlah baris tetap 1 |
| `test_expired_hold_no_longer_blocks` | setelah `travel(25)->hours()`, pengajuan kedua: 201 |
| `test_request_fails_while_item_is_locked` | pegang lock `rental-item:7` di tes: 409, tidak ada baris baru. Pakai `Sleep::fake(syncWithCarbon: true)`; tanpa itu `block()` menunggu selamanya karena waktu dibekukan |
| `test_invalid_input` | data provider, semua 422: tanggal akhir sebelum awal, tanggal awal kemarin, COD hari ini jam 09:00 (sudah lewat), `purpose_note` kosong, barang tidak ada, barang milik sendiri |
| `test_stranger_gets_404` | user ketiga membuka detail: 404 |
| `test_contact_hidden_until_paid` | `contact` null saat menunggu; terisi saat `SIAP_COD` |
| `test_index_only_returns_own_rentals` | `role=renter` dan `role=owner` masing-masing hanya milik user itu |
| `test_availability_is_public_and_anonymous` | 200 tanpa login; hanya berisi tiga field di atas |

- [ ] **Step 2:** `php artisan test --filter=RentalRequestTest`. Expected: FAIL (404 pada route).
- [ ] **Step 3: Implementasi pengajuan.** Cek bentrok dan insert di dalam lock per barang, karena belum ada baris barang yang bisa dikunci:

```php
try {
    return Cache::lock("rental-item:{$item->id}", 10)->block(3, fn () => DB::transaction(/* cek blocking()->overlapping(), lalu create */));
} catch (LockTimeoutException) {
    throw new RentalConflictException('Barang sedang diproses pengguna lain. Coba lagi.');
}
```

  Pesan bentrok: `Jadwal bentrok. Alat tidak tersedia pada tanggal tersebut.`
- [ ] **Step 4: Implementasi `RentalTransition::apply`:** transaksi, `lockForUpdate()->findOrFail()`, lempar `RentalConflictException('Status sewa sudah berubah. Muat ulang halaman.')` jika status tidak ada di `$allowedFrom`, update, lalu dispatch event.
- [ ] **Step 5: Implementasi controller, request, resource, policy, route.** Daftarkan `/availability` sebelum `/{rental}` dan beri `whereNumber('rental')`. Policy `view` memakai `Response::denyAsNotFound()`.
- [ ] **Step 6:** `php artisan test --filter=RentalRequestTest`. Expected: PASS.
- [ ] **Step 7:** `git commit -m "feat(backend): API pengajuan sewa dan ketersediaan jadwal"`

---

### Task 3: Persetujuan, penolakan, dan pelunasan

**Files:**
- Modify: `app/Services/RentalBookingService.php`, `app/Http/Controllers/RentalController.php`, `app/Policies/RentalPolicy.php`, `routes/api.php`
- Test: `tests/Feature/RentalApprovalTest.php`

**Interfaces:**
- Consumes: `RentalTransition::apply`, `RentalConflictException`.
- Produces:
  - `approve(int $rentalId): Rental`, `reject(int $rentalId, ?string $reason): Rental`
  - `markPaid(int $rentalId): Rental`, dipanggil fitur 9; tidak punya endpoint

Endpoint: `POST /{rental}/approve` dan `POST /{rental}/reject` (`reason` opsional, max 500). Hanya pemilik; penyewa 403, orang lain 404.

- [ ] **Step 1: Tulis tes yang gagal**

| Tes | Assertion |
|---|---|
| `test_owner_approves` | 200; `DISETUJUI_MENUNGGU_BAYAR`; `payment_expires_at` = now + 2 jam |
| `test_payment_deadline_never_passes_cod_time` | COD 1 jam lagi: `payment_expires_at` = `cod_at` |
| `test_cannot_approve_after_hold_expired` | hold lewat 1 menit, scheduler belum jalan: 409, status tetap |
| `test_cannot_approve_after_cod_time` | 409 |
| `test_renter_cannot_approve` | 403 |
| `test_owner_rejects_with_reason` | `DITOLAK`, alasan tersimpan |
| `test_reject_without_reason_uses_default` | `Jadwal pemilik berhalangan.` |
| `test_cannot_approve_rejected_rental` | 409 |
| `test_mark_paid` | `SIAP_COD`, `paid_at` = now |
| `test_mark_paid_twice_is_harmless` | panggilan kedua mengembalikan sewa yang sama; `Event::assertDispatchedTimes(RentalStatusChanged::class, 1)` |
| `test_mark_paid_after_cancellation_throws` | status `BATAL_OTOMATIS_SISTEM`: `RentalConflictException`, status tetap |
| `test_mark_paid_after_deadline_throws` | `payment_expires_at` lewat, scheduler belum jalan: `RentalConflictException` |

- [ ] **Step 2:** `php artisan test --filter=RentalApprovalTest`. Expected: FAIL.
- [ ] **Step 3:** Implementasikan ketiga method lewat `RentalTransition`. Pemeriksaan waktu dilakukan di dalam closure `$changes` supaya memakai baris yang terkunci. `markPaid` langsung mengembalikan sewa jika `paid_at` sudah terisi dan statusnya bukan status batal.
- [ ] **Step 4:** Jalankan tes yang sama. Expected: PASS.
- [ ] **Step 5:** `git commit -m "feat(backend): persetujuan, penolakan, dan pelunasan sewa"`

---

### Task 4: Pembatalan manual dan aturan refund

**Files:**
- Create: `app/Services/RefundPolicy.php`, `app/Data/Settlement.php`, `app/Services/RentalCancellationService.php`, `app/Http/Controllers/RentalCancellationController.php`
- Modify: `app/Policies/RentalPolicy.php`, `routes/api.php`
- Test: `tests/Unit/RefundPolicyTest.php`, `tests/Feature/RentalCancellationTest.php`

**Interfaces — Produces:**
- `final readonly class Settlement(int $refundAmount, int $ownerCompensation)`
- `RefundPolicy::forCancellation(Rental $rental, string $cancelledBy, CarbonInterface $at): Settlement`
- `RefundPolicy::forNoShow(Rental $rental, string $absentParty): Settlement`
- `RentalCancellationService::cancel(int $rentalId, User $actor, ?string $reason): Rental`

Endpoint: `GET /{rental}/cancellation-preview` (`{refund_amount, owner_compensation}`) dan `POST /{rental}/cancel` (`reason` opsional, max 500).

- [ ] **Step 1: Tulis tes unit yang gagal.** Sewa Rp150.001, deposit Rp200.000:

| Kondisi | refund | kompensasi |
|---|---|---|
| Belum bayar, siapa pun | 0 | 0 |
| Penyewa, 25 jam sebelum COD | 350001 | 0 |
| Penyewa, tepat 12 jam sebelum COD | 350001 | 0 |
| Penyewa, 11 jam 59 menit sebelum COD | 275000 | 75001 |
| Pemilik, 1 jam sebelum COD | 350001 | 0 |
| No-show `RENTER` | 200000 | 150001 |
| No-show `OWNER` | 350001 | 0 |

  Potongan = `(int) round($rentalCost * 0.5)`, sama dengan frontend. Refund + kompensasi selalu sama dengan total yang dibayar.

- [ ] **Step 2: Tulis tes fitur yang gagal**

| Tes | Assertion |
|---|---|
| `test_renter_cancels_pending_request` | `DIBATALKAN_MANUAL`, `cancelled_by` `RENTER`, refund 0, jadwal bisa diajukan lagi |
| `test_owner_cancels_paid_rental` | `cancelled_by` `OWNER`, refund penuh |
| `test_owner_must_reject_instead_of_cancel_pending` | 409 |
| `test_cannot_cancel_after_cod_time` | `SIAP_COD` dan COD sudah lewat: 409 |
| `test_cannot_cancel_running_rental` | `DISEWA`: 409 |
| `test_cancel_twice` | kedua kali 409, `refund_amount` tidak berubah |
| `test_preview_matches_actual_cancellation` | angka preview = angka tersimpan |
| `test_stranger_cannot_cancel` | 404 |

- [ ] **Step 3:** `php artisan test --filter="RefundPolicyTest|RentalCancellationTest"`. Expected: FAIL.
- [ ] **Step 4:** Implementasikan. Penyewa boleh batal dari tiga status sebelum serah terima; pemilik hanya dari `DISETUJUI_MENUNGGU_BAYAR` dan `SIAP_COD`.
- [ ] **Step 5:** Jalankan tes yang sama. Expected: PASS.
- [ ] **Step 6:** `git commit -m "feat(backend): pembatalan sewa dan perhitungan refund"`

---

### Task 5: Laporan no-show

**Files:**
- Modify: `app/Services/RentalCancellationService.php`, `app/Http/Controllers/RentalCancellationController.php`, `routes/api.php`
- Test: `tests/Feature/RentalNoShowTest.php`

**Interfaces:**
- Consumes: `RefundPolicy::forNoShow`.
- Produces: `reportNoShow(int $rentalId, User $reporter, UploadedFile $photo, ?string $notes): Rental`

Endpoint: `POST /{rental}/no-show`, multipart: `photo` (wajib, jpg/png/webp, max 2 MB), `notes` (opsional, max 500, disimpan di `cancel_reason`). Pihak yang absen selalu lawan dari pelapor, tidak diambil dari request.

- [ ] **Step 1: Tulis tes yang gagal** (`Storage::fake('local')`)

| Tes | Assertion |
|---|---|
| `test_owner_reports_absent_renter` | `BATAL_NO_SHOW`, `no_show_party` `RENTER`, `cancelled_by` `SYSTEM`, refund = deposit, kompensasi = sewa, foto tersimpan |
| `test_renter_reports_absent_owner` | `no_show_party` `OWNER`, refund penuh |
| `test_cannot_report_before_30_minutes` | 29 menit: 409; tepat 30 menit: 200 |
| `test_photo_is_required` | 422 |
| `test_only_paid_rentals` | `DISETUJUI_MENUNGGU_BAYAR`: 409 |
| `test_second_report_is_rejected` | laporan balasan pihak lain: 409, hasil pertama tetap, foto kedua tidak tertinggal di storage |

- [ ] **Step 2:** `php artisan test --filter=RentalNoShowTest`. Expected: FAIL.
- [ ] **Step 3:** Implementasikan. Simpan foto di disk `local` (privat), folder `no-show/`, dan hapus lagi jika transisi gagal.
- [ ] **Step 4:** Jalankan tes yang sama. Expected: PASS.
- [ ] **Step 5:** `git commit -m "feat(backend): pelaporan no-show COD"`

---

### Task 6: Pembatalan otomatis

**Files:**
- Create: `app/Console/Commands/CancelExpiredRentals.php`
- Modify: `app/Services/RentalCancellationService.php`, `routes/console.php`, `docker-compose.yml` (root repo)
- Test: `tests/Feature/CancelExpiredRentalsTest.php`

**Interfaces — Produces:** `cancelExpired(): int` (jumlah yang dibatalkan); command `rentals:cancel-expired`.

- [ ] **Step 1: Tulis tes yang gagal**

| Tes | Assertion |
|---|---|
| `test_cancels_unanswered_requests` | hold lewat: `BATAL_OTOMATIS_SISTEM`, `cancelled_by` `SYSTEM`, alasan `Pemilik tidak merespons dalam 24 jam.` |
| `test_cancels_unpaid_rentals` | batas bayar lewat: alasan `Batas waktu pembayaran terlewati.` |
| `test_leaves_other_rentals_alone` | hold yang masih berlaku dan `SIAP_COD` tidak berubah |
| `test_running_twice_cancels_once` | jalankan dua kali: event hanya sekali per sewa |
| `test_is_scheduled_every_minute` | ekspresi cron `* * * * *` |

- [ ] **Step 2:** `php artisan test --filter=CancelExpiredRentalsTest`. Expected: FAIL.
- [ ] **Step 3:** Implementasikan lewat `RentalTransition` per sewa. Periksa ulang batas waktu di dalam closure, dan lewati sewa yang melempar `RentalConflictException` (misalnya baru saja dibayar). Jadwalkan `everyMinute()->withoutOverlapping()`.
- [ ] **Step 4:** Tambahkan service `scheduler` di `docker-compose.yml`: build, environment, dan `depends_on` sama dengan `backend`, tanpa `ports`, dengan command `sh -c "cp -n .env.example .env || true; php artisan key:generate --force; php artisan schedule:work"`. Tanpa service ini pembatalan otomatis tidak pernah berjalan. Pengingat H-1 milik Alwan juga membutuhkannya.
- [ ] **Step 5:** `php artisan test`. Expected: semua PASS.
- [ ] **Step 6:** `docker compose up --build -d`, lalu `docker compose logs scheduler`. Expected: `rentals:cancel-expired` berjalan tiap menit di PostgreSQL tanpa error.
- [ ] **Step 7:** `git commit -m "feat(backend): pembatalan otomatis sewa kedaluwarsa"`

---

### Task 7: Sambungkan ke rating & notifikasi

**Kerjakan setelah `feat/backend-rating-notifikasi` masuk `main`** dan `main` sudah ditarik ke branch ini. Jika belum, buka PR untuk Task 0–6 dulu dan kerjakan ini di PR terpisah.

**Files:**
- Create: `app/Services/EloquentRentalDirectory.php`, `app/Listeners/SendRentalNotification.php`
- Modify: `app/Providers/AppServiceProvider.php` (ganti binding `RentalDirectory` untuk semua environment)
- Delete: `app/Services/DummyRentalDirectory.php`, setelah `ReviewNotificationSeeder` dialihkan membuat baris `rentals` sungguhan. Sepakati dengan Alwan karena ini filenya.
- Test: `tests/Feature/RentalIntegrationTest.php`

**Interfaces — Consumes** (dari branch Alwan): `RentalDirectory::find / activeEndingOn / activeEndedBefore`, `RentalInfo`, `NotificationService::rentalRequested / rentalApproved / rentalRejected / rentalCancelled`.

- [ ] **Step 1: Tulis tes yang gagal**

| Tes | Assertion |
|---|---|
| `test_directory_maps_rental` | `find()` mengembalikan data yang benar; `isCompleted` hanya true untuk `SELESAI` |
| `test_active_rentals_are_only_disewa` | `activeEndingOn` dan `activeEndedBefore` hanya memuat status `DISEWA` |
| `test_each_transition_notifies_the_right_person` | pengajuan: pemilik; setuju dan tolak: penyewa; semua jenis batal: kedua pihak |

- [ ] **Step 2:** `php artisan test --filter=RentalIntegrationTest`. Expected: FAIL.
- [ ] **Step 3:** Implementasikan; listener memilih method berdasarkan `$event->rental->status`. `SIAP_COD` diabaikan karena `paymentReceived` milik fitur 9.
- [ ] **Step 4:** `php artisan test`. Expected: semua PASS.
- [ ] **Step 5:** `git commit -m "feat(backend): hubungkan sewa dengan ulasan dan notifikasi"`

---

## Yang perlu disampaikan ke tim

- **Fiqri (9, 10):**
  - Saat webhook `PAID`, panggil `RentalBookingService::markPaid($payment->rental_id)`. Jika melempar `RentalConflictException`, uang masuk untuk pesanan yang sudah batal, jadi harus di-refund.
  - Ambil nominal dan batas waktu invoice dari `rentals` (`rental_cost`, `deposit_amount`, `payment_expires_at`). Saat ini `createInvoice` menerima nominal dari request, jadi penyewa bisa mengubah harganya, dan 2 jamnya dihitung dari pembuatan invoice, bukan dari persetujuan.
  - Dengarkan `RentalStatusChanged`; lakukan refund jika `refund_amount > 0`.
- **Triansyah (3, 4):** sediakan implementasi `ItemDirectory`; masukkan `owner_compensation` ke saldo pemilik.
- **Rayvan (5, 6):** kalender memakai `GET /api/rentals/availability`; perubahan ke `DISEWA` dan seterusnya lewat `RentalTransition::apply`.
- **Azriel (1):** tentukan guard (laporan menyebut JWT, README menyebut Sanctum) dan tambahkan `phone` di `users`.

## Di luar plan ini

- Menyambungkan halaman frontend ke API: butuh login sungguhan dari fitur 1, dibuat sebagai plan terpisah.
- Penyewaan paket barang: menunggu struktur paket dari fitur 3.
- Penalti reputasi pemilik: `cancelled_by = OWNER` sudah tercatat, tetapi dokumen belum menentukan bentuk penaltinya.
