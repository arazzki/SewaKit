<?php

namespace Database\Factories;

use App\Enums\HandoverStatus;
use App\Models\Handover;
use App\Models\User;
use App\Services\HandoverService;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Handover> */
class HandoverFactory extends Factory
{
    public function definition(): array
    {
        return [
            'rental_id' => fake()->unique()->numberBetween(1000, 999_999),
            'item_id' => null,
            'item_name' => 'ESP32 DevKit V1',
            'owner_id' => User::factory(),
            'renter_id' => User::factory(),
            'start_date' => now()->toDateString(),
            'end_date' => now()->addDays(2)->toDateString(),
            'cod_location' => 'Lobi Gedung TULT',
            'cod_time' => '10:00 WIB',
            'deposit_amount' => 50000,
            'fine_limit' => fn (array $attributes) => $attributes['deposit_amount'],
            'components' => [
                ['id' => 'board', 'name' => 'Board ESP32'],
                ['id' => 'kabel', 'name' => 'Kabel USB'],
            ],
            'code' => HandoverService::newCode(),
            'status' => HandoverStatus::SiapCod,
        ];
    }
}
