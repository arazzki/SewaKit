<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Events\RentalStatusChanged;
use App\Models\Item;
use App\Models\Rental;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Sleep;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class RentalRequestTest extends TestCase
{
    use RefreshDatabase;

    private User $renter;

    private User $owner;

    private Item $item;

    protected function setUp(): void
    {
        parent::setUp();

        // 4 Januari 2027, 10.00 WIB
        $this->travelTo('2027-01-04 03:00:00');
        $this->renter = User::factory()->create();
        $this->owner = User::factory()->create();

        $this->item = Item::factory()->create([
            'slug' => 'esp32',
            'name' => 'ESP32',
            'owner_id' => $this->owner->id,
            'price_per_day' => 50_000,
            'deposit' => 200_000,
        ]);
    }

    private function payload(array $override = []): array
    {
        return [...[
            'item' => 'esp32',
            'start_date' => '2027-01-10',
            'end_date' => '2027-01-12',
            'cod_time' => '13:00',
            'cod_location' => 'Lobi Gedung TULT',
            'purpose_note' => 'Praktikum IoT',
        ], ...$override];
    }

    public function test_guest_cannot_request(): void
    {
        $this->postJson('/api/rentals', $this->payload())->assertUnauthorized();
    }

    public function test_request_holds_schedule_for_24_hours(): void
    {
        Event::fake([RentalStatusChanged::class]);

        $this->actingAs($this->renter)->postJson('/api/rentals', $this->payload())
            ->assertCreated()
            ->assertJsonPath('data.status', 'MENUNGGU_PERSETUJUAN')
            ->assertJsonPath('data.startDate', '2027-01-10')
            ->assertJsonPath('data.endDate', '2027-01-12')
            ->assertJsonPath('data.totalDays', 3)
            ->assertJsonPath('data.rentalCost', 150_000)
            ->assertJsonPath('data.depositAmount', 200_000)
            ->assertJsonPath('data.holdExpiresAt', '2027-01-05T03:00:00+00:00')
            ->assertJsonPath('data.codAt', '2027-01-10T06:00:00+00:00');

        $rental = Rental::sole();
        $this->assertSame($this->renter->id, $rental->renter_id);
        $this->assertSame($this->owner->id, $rental->owner_id);
        $this->assertSame('2027-01-10 06:00:00', $rental->cod_at->utc()->toDateTimeString());
        Event::assertDispatched(fn (RentalStatusChanged $e) => $e->rental->is($rental) && $e->from === null);
    }

    public function test_client_price_is_ignored(): void
    {
        $this->actingAs($this->renter)
            ->postJson('/api/rentals', $this->payload(['rental_cost' => 1, 'deposit_amount' => 1]))
            ->assertCreated()
            ->assertJsonPath('data.rentalCost', 150_000)
            ->assertJsonPath('data.depositAmount', 200_000);
    }

    public function test_overlapping_request_is_rejected(): void
    {
        $this->actingAs($this->renter)->postJson('/api/rentals', $this->payload())->assertCreated();

        $this->actingAs(User::factory()->create())
            ->postJson('/api/rentals', $this->payload(['start_date' => '2027-01-12', 'end_date' => '2027-01-13']))
            ->assertConflict()
            ->assertJsonPath('message', 'Jadwal bentrok. Alat tidak tersedia pada tanggal tersebut.');

        $this->assertDatabaseCount('rentals', 1);
    }

    public function test_expired_hold_no_longer_blocks(): void
    {
        $this->actingAs($this->renter)->postJson('/api/rentals', $this->payload())->assertCreated();
        $this->travel(25)->hours();

        $this->actingAs(User::factory()->create())->postJson('/api/rentals', $this->payload())->assertCreated();
    }

    public function test_request_fails_while_item_is_locked(): void
    {
        // Tanpa ini block() menunggu selamanya karena waktu tes dibekukan.
        Sleep::fake(syncWithCarbon: true);
        Cache::lock("rental-item:{$this->item->id}", 60)->get();

        $this->actingAs($this->renter)->postJson('/api/rentals', $this->payload())
            ->assertConflict()
            ->assertJsonPath('message', 'Barang sedang diproses pengguna lain. Coba lagi.');

        $this->assertDatabaseCount('rentals', 0);
    }

    public function test_longest_allowed_rental_is_14_days(): void
    {
        $this->actingAs($this->renter)->postJson('/api/rentals', $this->payload(['end_date' => '2027-01-23']))
            ->assertCreated()->assertJsonPath('data.totalDays', 14);
    }

    public static function invalidInput(): array
    {
        return [
            'selesai sebelum mulai' => [['end_date' => '2027-01-09'], 'end_date'],
            'lebih dari 14 hari' => [['end_date' => '2027-01-24'], 'end_date'],
            'mulai kemarin' => [['start_date' => '2027-01-03'], 'start_date'],
            'jam COD sudah lewat' => [['start_date' => '2027-01-04', 'cod_time' => '09:00'], 'cod_time'],
            'tanpa keperluan' => [['purpose_note' => ''], 'purpose_note'],
            'barang tidak ada' => [['item' => 'tidak-ada'], 'item'],
            'slug bukan teks' => [['item' => ['esp32']], 'item'],
        ];
    }

    #[DataProvider('invalidInput')]
    public function test_invalid_input(array $override, string $field): void
    {
        $this->actingAs($this->renter)->postJson('/api/rentals', $this->payload($override))
            ->assertJsonValidationErrorFor($field);

        $this->assertDatabaseCount('rentals', 0);
    }

    public function test_today_follows_jakarta_date(): void
    {
        // 5 Januari 01.00 WIB, tetapi masih 4 Januari di UTC.
        $this->travelTo('2027-01-04 18:00:00');

        $this->actingAs($this->renter)
            ->postJson('/api/rentals', $this->payload(['start_date' => '2027-01-04']))
            ->assertJsonValidationErrorFor('start_date');
    }

    public function test_owner_cannot_rent_own_item(): void
    {
        $this->actingAs($this->owner)->postJson('/api/rentals', $this->payload())
            ->assertJsonValidationErrorFor('item');
    }

    public function test_hidden_item_cannot_be_requested(): void
    {
        $this->item->update(['is_active' => false]);

        $this->actingAs($this->renter)->postJson('/api/rentals', $this->payload())
            ->assertJsonValidationErrorFor('item');
        $this->getJson('/api/rentals/availability?item=esp32')->assertNotFound();
    }

    public function test_stranger_gets_404(): void
    {
        $rental = Rental::factory()->paid()->create();

        $this->actingAs(User::factory()->create())->getJson("/api/rentals/{$rental->id}")->assertNotFound();
        $this->actingAs($rental->owner)->getJson("/api/rentals/{$rental->id}")->assertOk();
    }

    public function test_contact_hidden_until_paid(): void
    {
        $rental = Rental::factory()->approved()->create();
        $this->actingAs($rental->renter);

        $this->getJson("/api/rentals/{$rental->id}")->assertOk()->assertJsonPath('data.contact', null);

        $rental->update(['status' => RentalStatus::SIAP_COD]);
        $this->getJson("/api/rentals/{$rental->id}")
            ->assertJsonPath('data.contact.owner.email', $rental->owner->email)
            ->assertJsonPath('data.contact.renter.email', $rental->renter->email)
            ->assertJsonPath('data.contact.owner.phone', null);

        $rental->owner->update(['phone' => '081234567890']);
        $this->getJson("/api/rentals/{$rental->id}")->assertJsonPath('data.contact.owner.phone', '081234567890');

        $rental->update(['status' => RentalStatus::DIBATALKAN_MANUAL]);
        $this->getJson("/api/rentals/{$rental->id}")->assertJsonPath('data.contact', null);
    }

    public function test_index_only_returns_own_rentals(): void
    {
        $asRenter = Rental::factory()->create(['renter_id' => $this->renter->id]);
        $asOwner = Rental::factory()->create(['owner_id' => $this->renter->id]);
        Rental::factory()->create();
        $this->actingAs($this->renter);

        $this->getJson('/api/rentals')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $asRenter->id);
        $this->getJson('/api/rentals?role=owner')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $asOwner->id);
        $this->getJson('/api/rentals?role=admin')->assertUnprocessable();
    }

    public function test_index_filters_by_status(): void
    {
        $waiting = Rental::factory()->create(['renter_id' => $this->renter->id]);
        $paid = Rental::factory()->paid()->create(['renter_id' => $this->renter->id]);
        Rental::factory()->create(['renter_id' => $this->renter->id, 'status' => RentalStatus::DITOLAK]);
        $this->actingAs($this->renter);

        $this->assertEqualsCanonicalizing(
            [$waiting->id, $paid->id],
            $this->getJson('/api/rentals?status[]=MENUNGGU_PERSETUJUAN&status[]=SIAP_COD')->assertOk()->json('data.*.id'),
        );
        $this->getJson('/api/rentals?status[]=NGAWUR')->assertJsonValidationErrors('status.0');
    }

    public function test_response_tells_the_viewer_their_role(): void
    {
        $rental = Rental::factory()->create();

        $this->actingAs($rental->renter)->getJson("/api/rentals/{$rental->id}")->assertJsonPath('data.viewerRole', 'RENTER');
        $this->actingAs($rental->owner)->getJson("/api/rentals/{$rental->id}")->assertJsonPath('data.viewerRole', 'OWNER');
    }

    public function test_availability_is_public_and_anonymous(): void
    {
        Rental::factory()->create(['item_id' => $this->item->id, 'start_date' => '2027-01-10', 'end_date' => '2027-01-12']);
        Rental::factory()->create(['item_id' => $this->item->id, 'status' => RentalStatus::DITOLAK]);
        Rental::factory()->create(['item_id' => Item::factory()->create()->id]);

        $this->getJson('/api/rentals/availability?item=esp32')
            ->assertOk()
            ->assertExactJson(['data' => [
                ['startDate' => '2027-01-10', 'endDate' => '2027-01-12', 'status' => 'hold'],
            ]]);
        $this->getJson('/api/rentals/availability')->assertUnprocessable();
    }
}
