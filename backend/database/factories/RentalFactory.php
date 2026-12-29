<?php

namespace Database\Factories;

use App\Enums\RentalStatus;
use App\Models\Rental;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Rental>
 */
class RentalFactory extends Factory
{
    public function definition(): array
    {
        return [
            'item_id' => 1,
            'item_name' => 'ESP32 DevKit V1',
            'owner_id' => User::factory(),
            'renter_id' => User::factory(),
            'start_date' => now()->addDays(7)->toDateString(),
            'end_date' => now()->addDays(8)->toDateString(),
            'total_days' => 2,
            'rental_cost' => 100_000,
            'deposit_amount' => 200_000,
            'fine_limit' => fn (array $attributes) => $attributes['deposit_amount'],
            'cod_location' => 'Lobi Gedung TULT',
            'cod_at' => now()->addDays(7),
            'purpose_note' => 'Praktikum IoT',
            'status' => RentalStatus::MENUNGGU_PERSETUJUAN,
            'hold_expires_at' => now()->addHours(24),
        ];
    }

    public function approved(): static
    {
        return $this->state(fn () => [
            'status' => RentalStatus::DISETUJUI_MENUNGGU_BAYAR,
            'payment_expires_at' => now()->addHours(2),
        ]);
    }

    public function paid(): static
    {
        return $this->approved()->state(fn () => [
            'status' => RentalStatus::SIAP_COD,
            'paid_at' => now(),
        ]);
    }
}
