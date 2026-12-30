<?php

namespace Database\Seeders;

use App\Enums\RentalStatus;
use App\Models\Category;
use App\Models\Item;
use App\Models\Rental;
use App\Models\User;
use App\Services\NotificationService;
use App\Services\WalletService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

/**
 * Data contoh Fitur 3 dan 4 untuk akun pemilik@sewakit.test: dua barang, satu sewa selesai
 * yang sudah mengisi saldo, dan satu penarikan yang menunggu Admin. Aman dijalankan berulang.
 */
class OwnerSeeder extends Seeder
{
    public function run(WalletService $wallets): void
    {
        $owner = User::where('email', HandoverSeeder::OWNER_EMAIL)->firstOrFail();
        $renter = User::where('email', HandoverSeeder::RENTER_EMAIL)->firstOrFail();

        $projector = $this->item($owner, 'acara-kegiatan', 'SWK-DEMO-001', [
            'slug' => 'proyektor-mini-3000-lumen-demo',
            'name' => 'Proyektor Mini 3.000 Lumen',
            'description' => 'Proyektor Full HD dengan input HDMI dan USB. Termasuk kabel HDMI 1,5 m dan remote.',
            'price_per_day' => 40_000,
            'deposit' => 200_000,
        ]);
        $this->item($owner, 'iot-elektronika', 'SWK-DEMO-002', [
            'slug' => 'paket-praktikum-iot-demo',
            'name' => 'Paket Praktikum IoT (ESP32 + Sensor)',
            'description' => 'ESP32 DevKit V1, sensor DHT22 dan HC-SR04, relay, breadboard, dan 20 kabel jumper.',
            'price_per_day' => 15_000,
            'deposit' => 75_000,
            'units_available' => 2,
        ]);

        if (Rental::where('owner_id', $owner->id)->exists()) {
            return;
        }

        $today = CarbonImmutable::today(NotificationService::TIMEZONE);
        $rental = Rental::create([
            'item_id' => $projector->id,
            'item_name' => $projector->name,
            'owner_id' => $owner->id,
            'renter_id' => $renter->id,
            'start_date' => $today->subDays(5)->toDateString(),
            'end_date' => $today->subDays(3)->toDateString(),
            'total_days' => 3,
            'rental_cost' => 120_000,
            'deposit_amount' => 200_000,
            'fine_limit' => 200_000,
            'cod_location' => $projector->cod_location,
            'cod_at' => $today->subDays(5)->setTime(10, 0)->utc(),
            'purpose_note' => 'Presentasi himpunan',
            'status' => RentalStatus::SELESAI,
            'hold_expires_at' => $today->subDays(6)->utc(),
            'paid_at' => $today->subDays(6)->utc(),
            'refund_amount' => 200_000,
            'owner_compensation' => 120_000,
        ]);
        $wallets->credit($rental);
        $bankAccount = ['bank_name' => 'BCA', 'account_number' => '1234567890', 'account_name' => $owner->name];
        $wallets->walletOf($owner)->update($bankAccount);
        $wallets->requestWithdrawal($owner, ['amount' => 50_000, ...$bankAccount]);
    }

    /** @param array<string, mixed> $attributes */
    private function item(User $owner, string $category, string $sku, array $attributes): Item
    {
        return Item::firstOrCreate(['sku' => $sku], [
            'cod_location' => 'Student Center / Area Sekre UKM',
            'condition' => 'Baik',
            ...$attributes,
            'owner_id' => $owner->id,
            'category_id' => Category::where('slug', $category)->firstOrFail()->id,
        ]);
    }
}
