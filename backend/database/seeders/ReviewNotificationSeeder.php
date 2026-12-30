<?php

namespace Database\Seeders;

use App\Enums\RentalStatus;
use App\Models\Item;
use App\Models\Notification;
use App\Models\Rental;
use App\Models\Review;
use App\Models\User;
use App\Services\NotificationService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

/** Data contoh fitur 11 & 12: php artisan db:seed --class=ReviewNotificationSeeder */
class ReviewNotificationSeeder extends Seeder
{
    private const OWNER_EMAIL = 'pemilik@sewakit.test';

    private const RENTER_EMAIL = 'penyewa@sewakit.test';

    public function run(): void
    {
        $this->call(CatalogSeeder::class);

        $renter = $this->user('Budi Santoso', self::RENTER_EMAIL);
        $owner = $this->user('Siti Aminah', self::OWNER_EMAIL);

        $today = CarbonImmutable::today(NotificationService::TIMEZONE);
        $reviewed = $this->rental($renter, $owner, 'esp32-devkit', $today->subDays(7), RentalStatus::SELESAI);
        // Sengaja belum diulas supaya form ulasan bisa dicoba.
        $this->rental($renter, $owner, 'kamera-mirrorless', $today->subDays(3), RentalStatus::SELESAI);
        // Bahan pengingat H-1 dan pemberitahuan terlambat.
        $this->rental($renter, $owner, 'multimeter-digital', $today->addDay(), RentalStatus::DISEWA);
        $this->rental($renter, $owner, 'proyektor-mini', $today->subDay(), RentalStatus::DISEWA);

        Review::firstOrCreate(['rental_id' => $reviewed->id, 'reviewer_id' => $renter->id], [
            'item_id' => $reviewed->item_id,
            'reviewee_id' => $owner->id,
            'reviewer_role' => Review::ROLE_PENYEWA,
            'rating' => 5,
            'comment' => 'Barang berfungsi sangat baik untuk praktikum IoT. Pemilik ramah dan tepat waktu saat COD di TULT.',
            'reply' => 'Terima kasih Budi! Ditunggu sewa berikutnya.',
            'replied_at' => now(),
        ]);
        Review::firstOrCreate(['rental_id' => $reviewed->id, 'reviewer_id' => $owner->id], [
            'item_id' => $reviewed->item_id,
            'reviewee_id' => $renter->id,
            'reviewer_role' => Review::ROLE_PEMILIK,
            'rating' => 4,
            'comment' => 'Barang kembali lengkap dan bersih.',
        ]);

        Notification::firstOrCreate(['dedupe_key' => 'seed:payment'], [
            'user_id' => $renter->id,
            'rental_id' => $reviewed->id,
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

    private function rental(User $renter, User $owner, string $slug, CarbonImmutable $end, RentalStatus $status): Rental
    {
        // Barang ini dipindahkan ke pemilik contoh supaya sisi pemilik bisa dicoba dengan akunnya.
        $item = Item::where('slug', $slug)->firstOrFail();
        $item->update(['owner_id' => $owner->id]);
        $start = $end->subDays(2);
        $codAt = $start->setTime(13, 0)->utc();

        return Rental::firstOrCreate(['renter_id' => $renter->id, 'owner_id' => $owner->id, 'item_id' => $item->id, 'status' => $status], [
            'item_name' => $item->name,
            'start_date' => $start->toDateString(),
            'end_date' => $end->toDateString(),
            'total_days' => 3,
            'rental_cost' => 45_000,
            'deposit_amount' => 50_000,
            'fine_limit' => 50_000,
            'cod_location' => 'Lobi Gedung TULT (Telkom University Landmark Tower)',
            'cod_at' => $codAt,
            'purpose_note' => 'Data contoh',
            'hold_expires_at' => $codAt,
            'payment_expires_at' => $codAt,
            'paid_at' => $codAt->subDay(),
        ]);
    }

    private function user(string $name, string $email): User
    {
        $user = User::firstOrCreate(['email' => $email], ['name' => $name, 'password' => 'password']);
        HandoverSeeder::verifyCampus($user);

        return $user;
    }
}
