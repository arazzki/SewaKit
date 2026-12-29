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

    private function escalate(?User $as = null): TestResponse
    {
        return $this->step($as ?? $this->rental->renter, 'return/dispute', ['reason' => 'Barang sudah saya serahkan di lobi.']);
    }

    private function resolve(int $fine): Rental
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']))
            ->postJson("/api/admin/disputes/{$this->handover->id}/resolve", ['fine_amount' => $fine, 'note' => 'Bukti cocok.'])
            ->assertOk()->assertJsonPath('data.fineAmount', $fine);

        return $this->rental->fresh();
    }

    /** Tanpa ini, pemilik bisa menahan deposit selamanya dengan terus menyangkal. */
    public function test_renter_asks_admin_after_the_owner_denies(): void
    {
        $this->claimAt('2027-01-14 06:00:00');
        $this->escalate()->assertConflict();
        $this->travelTo('2027-01-15 06:00:00');
        $this->step($this->rental->owner, 'return/deny')->assertOk();
        $this->escalate($this->rental->owner)->assertForbidden();

        // Terlambatnya dihitung sampai hari penyewa mencatat pengembalian; Admin bisa mengubahnya.
        $this->travelTo('2027-01-18 06:00:00');
        $this->escalate()->assertOk()
            ->assertJsonPath('data.status', 'SENGKETA')
            ->assertJsonPath('data.returnLateDays', 1)
            ->assertJsonPath('data.fineAmount', 50_000)
            ->assertJsonPath('data.returnedAt', null);
        $this->step($this->rental->owner, 'return/checklist', $this->checklist())->assertConflict();

        $rental = $this->resolve(0);
        $this->assertSame([RentalStatus::SELESAI, 200_000, 100_000], [$rental->status, $rental->refund_amount, $rental->owner_compensation]);
        $this->assertSame(100_000, $rental->owner->wallet->balance);
    }

    public function test_renter_cannot_ask_admin_without_a_denied_claim(): void
    {
        $this->travelTo('2027-01-13 06:00:00');
        $this->escalate()->assertConflict();
        $this->assertSame(RentalStatus::DISEWA, $this->rental->fresh()->status);
    }

    /** Batas kembali 13 Januari; 14 hari penuh tanpa kabar jatuh di 27 Januari WIB. */
    public function test_item_without_news_for_14_days_goes_to_admin(): void
    {
        $this->assertSame(RentalStatus::DISEWA, $this->settleAt('2027-01-26 16:59:00')->status);

        $this->assertSame(RentalStatus::SENGKETA, $this->settleAt('2027-01-26 17:00:00')->status);
        $this->actingAs($this->rental->owner)->getJson("/api/handovers/{$this->handover->id}")
            ->assertJsonPath('data.returnLateDays', 14)
            ->assertJsonPath('data.fineAmount', 200_000);
        foreach ([$this->rental->owner_id, $this->rental->renter_id] as $id) {
            $this->assertDatabaseHas('notifications', ['user_id' => $id, 'title' => 'Diperiksa admin']);
        }

        $rental = $this->resolve(200_000);
        $this->assertSame([0, 300_000], [$rental->refund_amount, $rental->owner_compensation]);
    }

    /** Catatan pengembalian yang belum dijawab punya batas 72 jam sendiri. */
    public function test_active_claim_is_not_sent_to_admin(): void
    {
        $this->claimAt('2027-01-26 10:00:00');

        $this->assertSame(RentalStatus::DISEWA, $this->settleAt('2027-01-27 06:00:00')->status);
        $this->assertSame(RentalStatus::SELESAI, $this->settleAt('2027-01-29 10:00:00')->status);
    }
}
