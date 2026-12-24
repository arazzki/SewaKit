<?php

namespace Tests\Feature;

use App\Enums\HandoverStatus;
use App\Enums\RentalStatus;
use App\Models\Handover;
use App\Models\HandoverPhoto;
use App\Models\Item;
use App\Models\Rental;
use App\Models\User;
use App\Services\RentalBookingService;
use App\Services\RentalCancellationService;
use Database\Seeders\HandoverSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Sambungan sewa (fitur 7 & 8) dengan serah terima (fitur 6). */
class HandoverRentalSyncTest extends TestCase
{
    use RefreshDatabase;

    private Rental $rental;

    private Handover $handover;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake(HandoverPhoto::DISK);
        $this->travelTo('2027-01-10 03:00:00');
        $this->rental = Rental::factory()->approved()->create([
            'item_id' => Item::factory()->create()->id,
            'start_date' => '2027-01-12',
            'end_date' => '2027-01-13',
            'cod_at' => '2027-01-12 06:00:00',
        ]);
        app(RentalBookingService::class)->markPaid($this->rental->id);
        $this->handover = Handover::where('rental_id', $this->rental->id)->firstOrFail();
        $this->travelTo('2027-01-12 06:35:00');
    }

    private function step(User $as, string $path, array $body = []): TestResponse
    {
        return $this->actingAs($as)->postJson("/api/handovers/{$this->handover->id}/{$path}", $body);
    }

    private function checklist(): array
    {
        return [
            'entries' => [['component_id' => 'unit', 'condition' => 'BAIK']],
            'photos' => [UploadedFile::fake()->create('barang.jpg', 200, 'image/jpeg')],
        ];
    }

    private function pickUp(): void
    {
        $this->step($this->rental->renter, 'pickup/checklist', $this->checklist())->assertOk();
        $this->step($this->rental->owner, 'pickup/confirm', ['code' => $this->handover->code])->assertOk();
    }

    private function assertBoth(RentalStatus $status): void
    {
        $this->assertSame($status, $this->rental->fresh()->status);
        $this->assertSame($status->value, $this->handover->fresh()->status->value);
    }

    public function test_payment_opens_handover_once_with_rental_data(): void
    {
        app(RentalBookingService::class)->markPaid($this->rental->id);

        $this->assertSame(1, Handover::count());
        $this->assertSame(
            [$this->rental->item_id, 'ESP32 DevKit V1', $this->rental->owner_id, $this->rental->renter_id, '2027-01-12', '2027-01-13', 'Lobi Gedung TULT', '13:00 WIB', 200_000, HandoverStatus::SiapCod],
            [$this->handover->item_id, $this->handover->item_name, $this->handover->owner_id, $this->handover->renter_id, $this->handover->start_date->toDateString(), $this->handover->end_date->toDateString(), $this->handover->cod_location, $this->handover->cod_time, $this->handover->deposit_amount, $this->handover->status],
        );
    }

    public function test_payment_still_works_when_item_was_deleted(): void
    {
        $rental = Rental::factory()->approved()->create(['item_id' => 9999]);

        app(RentalBookingService::class)->markPaid($rental->id);

        $this->assertNull(Handover::where('rental_id', $rental->id)->firstOrFail()->item_id);
    }

    public function test_rental_follows_handover_until_completed(): void
    {
        $this->pickUp();
        $this->assertBoth(RentalStatus::DISEWA);

        $this->step($this->rental->owner, 'return/checklist', $this->checklist())->assertOk();
        $this->assertBoth(RentalStatus::MENUNGGU_KONFIRMASI_PENGEMBALIAN);

        $this->step($this->rental->renter, 'return/confirm')->assertOk();
        $this->assertBoth(RentalStatus::SELESAI);
    }

    public function test_dispute_marks_rental_as_disputed(): void
    {
        $this->pickUp();
        $this->step($this->rental->owner, 'return/checklist', $this->checklist())->assertOk();
        $this->step($this->rental->renter, 'return/dispute', ['reason' => 'Probe sudah hilang sejak awal.'])->assertOk();

        $this->assertBoth(RentalStatus::SENGKETA);
    }

    public function test_no_show_is_rejected_after_pickup(): void
    {
        $this->pickUp();

        $this->actingAs($this->rental->renter)
            ->postJson("/api/rentals/{$this->rental->id}/no-show", ['photo' => UploadedFile::fake()->create('lokasi.jpg', 200, 'image/jpeg')])
            ->assertConflict();
        $this->assertBoth(RentalStatus::DISEWA);
    }

    public function test_cancelled_rental_closes_handover(): void
    {
        $this->travelTo('2027-01-10 04:00:00');
        app(RentalCancellationService::class)->cancel($this->rental->id, $this->rental->renter, null);

        $this->step($this->rental->renter, 'pickup/checklist', $this->checklist())
            ->assertConflict()
            ->assertJsonPath('message', 'Sewa ini sudah dibatalkan.');
        $this->step($this->rental->owner, 'pickup/confirm', ['code' => $this->handover->code])->assertConflict();
        $this->assertSame(HandoverStatus::SiapCod, $this->handover->fresh()->status);

        foreach ([$this->rental->renter, $this->rental->owner] as $user) {
            $this->actingAs($user)->getJson('/api/handovers')->assertOk()->assertJsonCount(0, 'data');
        }
    }

    public function test_wrong_code_changes_nothing(): void
    {
        $this->step($this->rental->renter, 'pickup/checklist', $this->checklist())->assertOk();
        $wrong = $this->handover->code === '000000' ? '111111' : '000000';

        $this->step($this->rental->owner, 'pickup/confirm', ['code' => $wrong])->assertUnprocessable();
        $this->assertBoth(RentalStatus::SIAP_COD);
    }

    public function test_seeded_accounts_can_log_in(): void
    {
        $this->seed(HandoverSeeder::class);

        foreach ([HandoverSeeder::RENTER_EMAIL, HandoverSeeder::OWNER_EMAIL] as $email) {
            $this->assertTrue(Hash::check(HandoverSeeder::DEMO_PASSWORD, User::where('email', $email)->firstOrFail()->password));
        }
    }
}
