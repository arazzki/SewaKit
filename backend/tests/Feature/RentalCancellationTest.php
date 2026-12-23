<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Models\Rental;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class RentalCancellationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2027-01-04 03:00:00');
    }

    private function cancel(Rental $rental, User $as, array $body = []): TestResponse
    {
        return $this->actingAs($as)->postJson("/api/rentals/{$rental->id}/cancel", $body);
    }

    public function test_renter_cancels_pending_request(): void
    {
        $rental = Rental::factory()->create();

        $this->cancel($rental, $rental->renter, ['reason' => 'Praktikum diundur'])
            ->assertOk()
            ->assertJsonPath('data.status', 'DIBATALKAN_MANUAL')
            ->assertJsonPath('data.cancelledBy', 'RENTER')
            ->assertJsonPath('data.cancelReason', 'Praktikum diundur')
            ->assertJsonPath('data.cancelledAt', '2027-01-04T03:00:00+00:00')
            ->assertJsonPath('data.refundAmount', 0);
        $this->assertFalse(Rental::blocking()->exists());
    }

    public function test_owner_cancels_paid_rental(): void
    {
        $rental = Rental::factory()->paid()->create(['cod_at' => now()->addHour()]);

        $this->cancel($rental, $rental->owner)
            ->assertOk()
            ->assertJsonPath('data.cancelledBy', 'OWNER')
            ->assertJsonPath('data.refundAmount', 300_000)
            ->assertJsonPath('data.ownerCompensation', 0);
    }

    public function test_owner_must_reject_instead_of_cancel_pending(): void
    {
        $rental = Rental::factory()->create();

        $this->cancel($rental, $rental->owner)->assertConflict();
        $this->assertSame(RentalStatus::MENUNGGU_PERSETUJUAN, $rental->fresh()->status);
    }

    public function test_cannot_cancel_after_cod_time(): void
    {
        $rental = Rental::factory()->paid()->create(['cod_at' => now()->subMinute()]);

        $this->cancel($rental, $rental->renter)->assertConflict();
        $this->cancel($rental, $rental->owner)->assertConflict();
        $this->assertSame(RentalStatus::SIAP_COD, $rental->fresh()->status);
    }

    public function test_cannot_cancel_running_rental(): void
    {
        $rental = Rental::factory()->paid()->create(['status' => RentalStatus::DISEWA]);

        $this->cancel($rental, $rental->renter)->assertConflict();
    }

    public function test_cancel_twice(): void
    {
        $rental = Rental::factory()->paid()->create(['cod_at' => now()->addHours(13)]);
        $this->cancel($rental, $rental->renter)->assertJsonPath('data.refundAmount', 300_000);

        $this->travel(2)->hours();

        $this->cancel($rental, $rental->renter)->assertConflict();
        $this->assertSame(300_000, $rental->fresh()->refund_amount);
    }

    public function test_preview_matches_actual_cancellation(): void
    {
        $rental = Rental::factory()->paid()->create(['cod_at' => now()->addHours(5)]);

        $this->actingAs($rental->renter)->getJson("/api/rentals/{$rental->id}/cancellation-preview")
            ->assertOk()
            ->assertExactJson(['data' => ['refundAmount' => 250_000, 'ownerCompensation' => 50_000]]);
        $this->assertSame(RentalStatus::SIAP_COD, $rental->fresh()->status);

        $this->cancel($rental, $rental->renter)
            ->assertJsonPath('data.refundAmount', 250_000)
            ->assertJsonPath('data.ownerCompensation', 50_000);
        $this->getJson("/api/rentals/{$rental->id}/cancellation-preview")->assertConflict();
    }

    public function test_stranger_cannot_cancel(): void
    {
        $rental = Rental::factory()->create();
        $stranger = User::factory()->create();

        $this->cancel($rental, $stranger)->assertNotFound();
        $this->getJson("/api/rentals/{$rental->id}/cancellation-preview")->assertNotFound();
    }
}
