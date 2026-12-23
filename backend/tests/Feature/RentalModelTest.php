<?php

namespace Tests\Feature;

use App\Models\Rental;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RentalModelTest extends TestCase
{
    use RefreshDatabase;

    public function test_overlap_is_inclusive_on_both_ends(): void
    {
        Rental::factory()->create(['start_date' => '2027-01-10', 'end_date' => '2027-01-12']);

        $overlaps = fn (string $start, string $end) => Rental::overlapping($start, $end)->exists();

        $this->assertTrue($overlaps('2027-01-12', '2027-01-14'));
        $this->assertTrue($overlaps('2027-01-08', '2027-01-10'));
        $this->assertFalse($overlaps('2027-01-13', '2027-01-14'));
        $this->assertFalse($overlaps('2027-01-08', '2027-01-09'));
    }

    public function test_only_live_rentals_block_the_schedule(): void
    {
        $this->freezeTime();
        $blocks = fn (array $attributes) => Rental::blocking()
            ->whereKey(Rental::factory()->create($attributes)->id)
            ->exists();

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
}
