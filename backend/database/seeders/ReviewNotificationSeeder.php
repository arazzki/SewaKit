<?php

namespace Database\Seeders;

use App\Models\Notification;
use App\Models\Review;
use App\Models\User;
use App\Services\DummyRentalDirectory;
use Illuminate\Database\Seeder;

/** Data contoh fitur 11 & 12: php artisan db:seed --class=ReviewNotificationSeeder */
class ReviewNotificationSeeder extends Seeder
{
    public function run(): void
    {
        $renter = $this->user('Budi Santoso', DummyRentalDirectory::RENTER_EMAIL);
        $owner = $this->user('Siti Aminah', DummyRentalDirectory::OWNER_EMAIL);

        // Sewa contoh #2 sengaja belum diulas supaya form ulasan bisa dicoba.
        Review::firstOrCreate(['rental_id' => 1, 'reviewer_id' => $renter->id], [
            'item_id' => 1,
            'reviewee_id' => $owner->id,
            'reviewer_role' => Review::ROLE_PENYEWA,
            'rating' => 5,
            'comment' => 'Barang berfungsi sangat baik untuk praktikum IoT. Pemilik ramah dan tepat waktu saat COD di TULT.',
            'reply' => 'Terima kasih Budi! Ditunggu sewa berikutnya.',
            'replied_at' => now(),
        ]);
        Review::firstOrCreate(['rental_id' => 1, 'reviewer_id' => $owner->id], [
            'item_id' => 1,
            'reviewee_id' => $renter->id,
            'reviewer_role' => Review::ROLE_PEMILIK,
            'rating' => 4,
            'comment' => 'Barang kembali lengkap dan bersih.',
        ]);

        Notification::firstOrCreate(['dedupe_key' => 'seed:payment'], [
            'user_id' => $renter->id,
            'rental_id' => 1,
            'type' => Notification::TYPE_TRANSAKSI,
            'title' => 'Pembayaran Diterima',
            'message' => 'Pembayaran sewa ESP32 DevKit V1 telah diterima. Kontak untuk janjian COD kini terbuka.',
        ]);
        Notification::firstOrCreate(['dedupe_key' => 'seed:system'], [
            'user_id' => $renter->id,
            'type' => Notification::TYPE_SISTEM,
            'title' => 'Protokol Keamanan Kampus',
            'message' => 'Pastikan foto checklist kondisi awal diambil bersama pemilik saat serah terima.',
            'is_read' => true,
        ]);
    }

    private function user(string $name, string $email): User
    {
        return User::firstOrCreate(['email' => $email], ['name' => $name, 'password' => 'password']);
    }
}
