<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Models\Item;
use App\Models\Rental;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Jadwal barang dihitung dari sewa (fitur 7) dan jumlah unit, lalu dipakai form sewa dan katalog (fitur 5). */
class RentalScheduleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // 4 Januari 2027, 10.00 WIB
        $this->travelTo('2027-01-04 03:00:00');
    }

    private function item(int $units, string $slug = 'multimeter'): Item
    {
        return Item::factory()->create(['slug' => $slug, 'units_available' => $units]);
    }

    private function rent(Item $item, string $start, string $end, bool $paid = true): Rental
    {
        $factory = $paid ? Rental::factory()->paid() : Rental::factory();

        return $factory->create(['item_id' => $item->id, 'start_date' => $start, 'end_date' => $end]);
    }

    private function request(Item $item, string $start, string $end)
    {
        return $this->actingAs(User::factory()->create())->postJson('/api/rentals', [
            'item' => $item->slug,
            'start_date' => $start,
            'end_date' => $end,
            'cod_time' => '13:00',
            'cod_location' => 'Lobi Gedung TULT',
            'purpose_note' => 'Praktikum',
        ]);
    }

    public function test_dates_are_full_only_when_every_unit_is_taken(): void
    {
        $item = $this->item(units: 2);
        $this->rent($item, '2027-01-10', '2027-01-14');

        $this->getJson('/api/rentals/availability?item=multimeter')->assertOk()->assertExactJson(['data' => []]);

        $this->rent($item, '2027-01-12', '2027-01-16');

        $this->getJson('/api/rentals/availability?item=multimeter')->assertExactJson(['data' => [
            ['startDate' => '2027-01-12', 'endDate' => '2027-01-14', 'status' => 'booked'],
        ]]);
    }

    public function test_date_is_on_hold_while_an_unpaid_rental_takes_the_last_unit(): void
    {
        $item = $this->item(units: 2);
        $this->rent($item, '2027-01-10', '2027-01-12');
        $this->rent($item, '2027-01-10', '2027-01-11', paid: false);
        $this->rent($item, '2027-01-12', '2027-01-12');

        $this->getJson('/api/rentals/availability?item=multimeter')->assertExactJson(['data' => [
            ['startDate' => '2027-01-10', 'endDate' => '2027-01-11', 'status' => 'hold'],
            ['startDate' => '2027-01-12', 'endDate' => '2027-01-12', 'status' => 'booked'],
        ]]);
    }

    public function test_running_rental_is_shown_from_today(): void
    {
        $this->rent($this->item(units: 1), '2027-01-01', '2027-01-05');

        $this->getJson('/api/rentals/availability?item=multimeter')->assertExactJson(['data' => [
            ['startDate' => '2027-01-04', 'endDate' => '2027-01-05', 'status' => 'booked'],
        ]]);
    }

    public function test_other_units_can_still_be_requested(): void
    {
        $item = $this->item(units: 2);
        $this->rent($item, '2027-01-10', '2027-01-12');

        $this->request($item, '2027-01-11', '2027-01-13')->assertCreated();
        $this->request($item, '2027-01-12', '2027-01-15')->assertConflict();
    }

    /** Dua sewa yang tidak saling bertemu cukup memakai satu unit yang sama. */
    public function test_rentals_that_do_not_meet_share_a_unit(): void
    {
        $item = $this->item(units: 2);
        $this->rent($item, '2027-01-10', '2027-01-11');
        $this->rent($item, '2027-01-12', '2027-01-13');

        $this->request($item, '2027-01-10', '2027-01-13')->assertCreated();
        $this->request($item, '2027-01-10', '2027-01-13')->assertConflict();
    }

    public function test_item_without_units_cannot_be_requested(): void
    {
        $this->request($this->item(units: 0), '2027-01-10', '2027-01-12')
            ->assertJsonValidationErrors(['item' => 'Stok barang sedang habis.']);
    }

    public function test_catalog_calendar_and_date_filter_follow_rentals(): void
    {
        $full = $this->item(units: 1, slug: 'penuh');
        $partial = $this->item(units: 2, slug: 'sisa-satu');
        $rejected = $this->item(units: 1, slug: 'ditolak');
        $this->rent($full, '2027-01-10', '2027-01-12');
        $this->rent($partial, '2027-01-10', '2027-01-12');
        $this->rent($rejected, '2027-01-10', '2027-01-12')->update(['status' => RentalStatus::DITOLAK]);

        $slugs = fn (string $start, string $end) => $this
            ->getJson("/api/catalog/items?start_date={$start}&end_date={$end}")->assertOk()->json('data.*.id');

        $this->assertEqualsCanonicalizing(['sisa-satu', 'ditolak'], $slugs('2027-01-12', '2027-01-20'));
        $this->assertCount(3, $slugs('2027-01-13', '2027-01-20'));

        $this->getJson('/api/catalog/items/penuh/availability?month=2027-01')
            ->assertJsonPath('data.days.8.status', 'available')
            ->assertJsonPath('data.days.9.status', 'booked')
            ->assertJsonPath('data.days.9.note', 'Sudah disewa')
            ->assertJsonPath('data.days.11.status', 'booked')
            ->assertJsonPath('data.days.12.status', 'available');
        $this->getJson('/api/catalog/items/sisa-satu/availability?month=2027-01')
            ->assertJsonPath('data.days.9.status', 'available');
    }
}
