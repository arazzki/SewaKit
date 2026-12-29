# Rencana: deposit bertingkat

**Desain:** `docs/superpowers/specs/2026-12-30-deposit-bertingkat-design.md`. Satu commit per tahap, tes server lulus di tiap tahap, tes ditulis sebelum kodenya.

**Aturan yang berlaku di semua tahap:** status sewa hanya lewat `RentalTransition`, saldo hanya lewat `WalletService`, migration lama tidak diubah, dan sewa lama menghasilkan pembagian uang yang sama.

- [ ] **1. Verifikasi kampus.** Kode email dipisah dari `AdminOtpService` menjadi `EmailCodeService`, dipakai admin dan `CampusVerificationService`. `POST /api/auth/campus-email` mengirim kode, `POST /api/auth/campus-email/verify` memeriksanya. `POST /api/rentals` menjawab 403 kalau belum terverifikasi. Alamat dengan `+` ditolak karena masuk ke kotak surat yang sama. Tes: `CampusVerificationTest`.
- [ ] **2. Nilai barang.** `App\Services\DepositPolicy` memegang semua angka: `maxDeposit(int $itemValue): int` dan `fineLimit(int $deposit, ?int $itemValue): int`. Dipakai `SaveItemRequest`. Permintaan yang hanya berisi `is_active` tidak butuh nilai barang. Tes: `DepositPolicyTest`, `OwnerItemTest`.
- [ ] **3. Batas denda.** `fine_limit` dicatat saat pengajuan dan disalin ke serah terima. `Handover::depositRefund()` jadi satu-satunya hitungan sisa deposit. Penyewa mengirim `agreed_fine_limit`, dan server menolak kalau nilainya sudah berubah. Tes: `NoDepositRentalTest`; `DepositSettlementTest` lama tidak diubah.
- [ ] **4. Tagihan denda.** `FineBill`, `FineBillService` (buka, tagih, cek, lunas, hapus, cocokkan), `WalletService::creditFine()`. Webhook mencari `payments` dulu, lalu `fine_bills`. Tes: `FineBillTest`, termasuk denda lunas yang tidak pernah di-refund.
- [ ] **5. Batas 2 sewa tanpa deposit.** Dicek di `RentalBookingService::request()` dengan baris penyewa terkunci. Tes: `NoDepositRentalTest`.
- [ ] **6. Tampilan.** Verifikasi di Profil dan form sewa, nilai barang di form barang, centang persetujuan, tagihan di Deposit & Klaim, tagihan di halaman Admin dan peringatan saat memblokir, Bantuan, Cara Kerja, dan README.
- [ ] **7. Pembuktian.** Semua tes, lint, build, PostgreSQL maju dan mundur, lalu browser per peran dan ukuran HP dengan database terpisah dan Xendit mode test.
