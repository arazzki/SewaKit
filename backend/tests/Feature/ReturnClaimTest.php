<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Models\Handover;
use App\Models\HandoverPhoto;
use App\Models\Item;
use App\Models\Rental;
use App\Models\User;
use App\Services\RentalBookingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Fitur 6: penyewa mencatat pengembalian. Sewa 50.000/hari, deposit 200.000, jatuh tempo 13 Januari. */
class ReturnClaimTest extends TestCase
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

        $this->travelTo('2027-01-12 06:10:00');
        $this->step($this->rental->renter, 'pickup/checklist', $this->checklist())->assertOk();
        $this->step($this->rental->owner, 'pickup/confirm', ['code' => $this->handover->code])->assertOk();
    }

    private function step(User $as, string $path, array $body = []): TestResponse
    {
        return $this->actingAs($as)->postJson("/api/handovers/{$this->handover->id}/{$path}", $body);
    }

    private function checklist(): array
    {
        return [
            'entries' => [['component_id' => 'unit', 'condition' => 'BAIK']],
            'photos' => [UploadedFile::fake()->create('barang.jpg', 100, 'image/jpeg')],
        ];
    }

    private function claimAt(string $time): void
    {
        $this->travelTo($time);
        $this->step($this->rental->renter, 'return/claim')->assertOk()->assertJsonPath('data.status', 'DISEWA');
    }

    private function settleAt(string $time): Rental
    {
        $this->travelTo($time);
        $this->artisan('rentals:settle-overdue')->assertSuccessful();

        return $this->rental->fresh();
    }

    public function test_late_fine_stops_at_the_claimed_day(): void
    {
        $this->claimAt('2027-01-13 06:00:00');

        $this->travelTo('2027-01-15 05:00:00');
        $this->step($this->rental->owner, 'return/checklist', $this->checklist())
            ->assertOk()->assertJsonPath('data.returnLateDays', 0)->assertJsonPath('data.fineAmount', 0);
    }

    public function test_late_claim_is_still_fined(): void
    {
        $this->claimAt('2027-01-14 06:00:00');

        $this->travelTo('2027-01-16 05:00:00');
        $this->step($this->rental->owner, 'return/checklist', $this->checklist())
            ->assertJsonPath('data.returnLateDays', 1)->assertJsonPath('data.fineAmount', 50_000);
    }

    public function test_denied_claim_no_longer_counts(): void
    {
        $this->claimAt('2027-01-13 06:00:00');
        $this->step($this->rental->renter, 'return/deny')->assertForbidden();
        $this->step($this->rental->owner, 'return/deny')->assertOk()
            ->assertJsonPath('data.returnClaimedAt', '2027-01-13T06:00:00+00:00')
            ->assertJsonPath('data.returnClaimDeniedAt', '2027-01-13T06:00:00+00:00');
        $this->step($this->rental->owner, 'return/deny')->assertConflict();
        $this->assertSame(RentalStatus::DISEWA, $this->settleAt('2027-01-17 06:00:00')->status);

        $this->step($this->rental->owner, 'return/checklist', $this->checklist())->assertJsonPath('data.returnLateDays', 4);
    }

    public function test_only_the_renter_claims_once(): void
    {
        $this->step($this->rental->owner, 'return/claim')->assertForbidden();
        $this->claimAt('2027-01-13 06:00:00');
        $this->step($this->rental->renter, 'return/claim')->assertConflict();
    }

    public function test_unanswered_claim_finishes_after_72_hours(): void
    {
        $this->claimAt('2027-01-14 06:00:00');
        $this->assertSame(RentalStatus::DISEWA, $this->settleAt('2027-01-17 05:59:00')->status);

        $rental = $this->settleAt('2027-01-17 06:00:00');
        $this->assertSame([RentalStatus::SELESAI, 150_000, 150_000], [$rental->status, $rental->refund_amount, $rental->owner_compensation]);
        $this->assertSame(150_000, $rental->owner->wallet->balance);
    }

    public function test_unconfirmed_return_finishes_after_48_hours(): void
    {
        $this->travelTo('2027-01-13 06:00:00');
        $this->step($this->rental->owner, 'return/checklist', $this->checklist())
            ->assertOk()->assertJsonPath('data.confirmDeadlineAt', '2027-01-15T06:00:00+00:00');
        $this->assertSame(RentalStatus::MENUNGGU_KONFIRMASI_PENGEMBALIAN, $this->settleAt('2027-01-15 05:59:00')->status);

        $rental = $this->settleAt('2027-01-15 06:00:00');
        $this->settleAt('2027-01-16 06:00:00');
        $this->assertSame([RentalStatus::SELESAI, 200_000, 100_000], [$rental->status, $rental->refund_amount, $rental->owner_compensation]);
        $this->assertSame(100_000, $rental->owner->wallet->balance);
    }

    public function test_disputed_return_is_never_finished_automatically(): void
    {
        $this->travelTo('2027-01-13 06:00:00');
        $this->step($this->rental->owner, 'return/checklist', $this->checklist())->assertOk();
        $this->step($this->rental->renter, 'return/dispute', ['reason' => 'Fotonya bukan barang saya.'])->assertOk();

        $this->assertSame(RentalStatus::SENGKETA, $this->settleAt('2027-03-01 00:00:00')->status);
    }
}
