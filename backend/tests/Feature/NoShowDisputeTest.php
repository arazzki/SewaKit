<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Models\Handover;
use App\Models\Item;
use App\Models\Notification;
use App\Models\Rental;
use App\Models\User;
use App\Services\RentalBookingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Fitur 8: laporan tidak hadir bisa dibantah. Sewa 100.000, deposit 200.000. */
class NoShowDisputeTest extends TestCase
{
    use RefreshDatabase;

    private Rental $rental;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');
        $this->travelTo('2027-01-10 03:00:00');
        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->rental = Rental::factory()->approved()->create([
            'item_id' => Item::factory()->create()->id,
            'start_date' => '2027-01-12',
            'end_date' => '2027-01-13',
            'cod_at' => '2027-01-12 06:00:00',
        ]);
        app(RentalBookingService::class)->markPaid($this->rental->id);
        $this->travelTo('2027-01-12 06:31:00');
    }

    private function report(User $as): TestResponse
    {
        return $this->actingAs($as)->postJson("/api/rentals/{$this->rental->id}/no-show", [
            'photo' => UploadedFile::fake()->create('lokasi.jpg', 100, 'image/jpeg'),
            'notes' => 'Sudah ditunggu.',
        ]);
    }

    private function object(User $as, string $reason = 'Saya datang tepat waktu di lobi.'): TestResponse
    {
        return $this->actingAs($as)->postJson("/api/rentals/{$this->rental->id}/no-show/objection", ['reason' => $reason]);
    }

    private function resolve(string $absent, ?User $as = null, string $note = 'Foto cocok.'): TestResponse
    {
        return $this->actingAs($as ?? $this->admin)
            ->postJson("/api/admin/no-shows/{$this->rental->id}/resolve", ['absent_party' => $absent, 'note' => $note]);
    }

    private function fillPickupChecklist(): void
    {
        $handover = Handover::where('rental_id', $this->rental->id)->firstOrFail();
        $this->actingAs($this->rental->renter)->postJson("/api/handovers/{$handover->id}/pickup/checklist", [
            'entries' => [['component_id' => 'unit', 'condition' => 'BAIK']],
            'photos' => [UploadedFile::fake()->create('barang.jpg', 100, 'image/jpeg')],
        ])->assertOk();
    }

    /** @param  array{RentalStatus, int|null, int|null}  $expected */
    private function assertOutcome(array $expected): void
    {
        $rental = $this->rental->fresh();
        $this->assertSame($expected, [$rental->status, $rental->refund_amount, $rental->owner_compensation]);
        $this->assertSame((int) $expected[2], (int) $rental->owner->wallet?->balance);
    }

    public function test_report_holds_the_money_and_tells_the_accused(): void
    {
        $this->report($this->rental->owner)
            ->assertOk()
            ->assertJsonPath('data.status', 'LAPORAN_NO_SHOW')
            ->assertJsonPath('data.noShowDeadlineAt', '2027-01-13T06:31:00+00:00');

        $this->artisan('rentals:settle-overdue')->assertSuccessful();
        $this->assertOutcome([RentalStatus::LAPORAN_NO_SHOW, null, null]);
        $this->assertTrue(Rental::blocking()->exists());
        $this->assertTrue(Notification::where('user_id', $this->rental->renter_id)->where('title', 'Anda Dilaporkan Tidak Hadir')->exists());
    }

    public function test_undisputed_report_is_settled_after_24_hours(): void
    {
        $this->report($this->rental->owner)->assertOk();
        $this->travelTo('2027-01-13 06:31:00');
        $this->object($this->rental->renter)->assertConflict();

        $this->artisan('rentals:settle-overdue')->assertSuccessful();
        $this->artisan('rentals:settle-overdue')->assertSuccessful();

        $this->assertOutcome([RentalStatus::BATAL_NO_SHOW, 200_000, 100_000]);
    }

    public function test_objection_waits_for_admin(): void
    {
        $this->report($this->rental->owner)->assertOk();
        $this->object($this->rental->renter)->assertOk()->assertJsonPath('data.noShowObjection', 'Saya datang tepat waktu di lobi.');
        $this->object($this->rental->renter)->assertConflict();

        $this->travelTo('2027-02-20 00:00:00');
        $this->artisan('rentals:settle-overdue')->assertSuccessful();
        $this->assertOutcome([RentalStatus::LAPORAN_NO_SHOW, null, null]);

        $this->resolve('OWNER')->assertOk()->assertJsonPath('data.status', 'BATAL_NO_SHOW');
        $this->assertOutcome([RentalStatus::BATAL_NO_SHOW, 300_000, 0]);
        $this->assertSame('OWNER', $this->rental->fresh()->no_show_party);
        $this->resolve('RENTER')->assertConflict();
    }

    public function test_only_the_accused_can_object_with_a_real_reason(): void
    {
        $this->report($this->rental->owner)->assertOk();

        $this->object($this->rental->owner)->assertForbidden();
        $this->object(User::factory()->create())->assertNotFound();
        $this->object($this->rental->renter, 'tidak')->assertJsonValidationErrorFor('reason');
    }

    public function test_only_neutral_admin_decides_disputed_reports(): void
    {
        $this->report($this->rental->owner)->assertOk();
        $this->resolve('RENTER')->assertConflict();
        $this->object($this->rental->renter)->assertOk();

        $this->resolve('RENTER', $this->rental->renter)->assertForbidden();
        $this->rental->owner->update(['role' => 'admin']);
        $this->resolve('RENTER', $this->rental->owner->fresh())->assertForbidden();
        $this->resolve('SYSTEM')->assertJsonValidationErrorFor('absent_party');
        $this->resolve('RENTER', note: '')->assertJsonValidationErrorFor('note');
        $this->assertOutcome([RentalStatus::LAPORAN_NO_SHOW, null, null]);
    }

    public function test_admin_queue_shows_evidence(): void
    {
        $this->fillPickupChecklist();
        $this->report($this->rental->owner)->assertOk();
        $list = fn () => $this->actingAs($this->admin)->getJson('/api/admin/no-shows')->assertOk();
        $list()->assertJsonCount(0, 'data');

        $this->object($this->rental->renter)->assertOk();
        $list()->assertJsonPath('data.0.id', $this->rental->id)
            ->assertJsonPath('data.0.reportedParty', 'RENTER')
            ->assertJsonPath('data.0.renterCheckedItem', true)
            ->assertJsonPath('data.0.needsDecision', true);
        $this->actingAs($this->rental->renter)->getJson('/api/admin/no-shows')->assertForbidden();
    }

    public function test_photo_is_visible_to_both_parties_and_admin_only(): void
    {
        $url = "/api/rentals/{$this->rental->id}/no-show/photo";
        $this->actingAs($this->rental->renter)->get($url)->assertNotFound();
        $this->report($this->rental->owner)->assertOk();

        foreach ([$this->rental->renter, $this->rental->owner, $this->admin] as $user) {
            $this->actingAs($user)->get($url)->assertOk();
        }
        $this->actingAs(User::factory()->create())->get($url)->assertNotFound();
    }

    public function test_handover_is_frozen_while_report_is_open(): void
    {
        $this->fillPickupChecklist();
        $this->report($this->rental->owner)->assertOk();
        $handover = Handover::where('rental_id', $this->rental->id)->firstOrFail();

        $this->actingAs($this->rental->owner)
            ->postJson("/api/handovers/{$handover->id}/pickup/confirm", ['code' => $handover->code])
            ->assertConflict();
        $this->actingAs($this->rental->owner)->getJson('/api/handovers')->assertJsonCount(0, 'data');
    }

    public function test_paid_rental_nobody_acts_on_is_refunded_after_24_hours(): void
    {
        $this->travelTo('2027-01-13 05:59:00');
        $this->artisan('rentals:settle-overdue')->assertSuccessful();
        $this->assertOutcome([RentalStatus::SIAP_COD, null, null]);

        $this->travelTo('2027-01-13 06:00:00');
        $this->artisan('rentals:settle-overdue')->assertSuccessful();
        $this->assertOutcome([RentalStatus::BATAL_OTOMATIS_SISTEM, 300_000, 0]);
    }

    public function test_checked_item_without_code_goes_to_admin(): void
    {
        $this->fillPickupChecklist();
        $this->travelTo('2027-01-13 06:00:00');
        $this->artisan('rentals:settle-overdue')->assertSuccessful();
        $this->assertOutcome([RentalStatus::LAPORAN_NO_SHOW, null, null]);

        $this->actingAs($this->admin)->getJson('/api/admin/no-shows')
            ->assertJsonPath('data.0.reportedParty', null)
            ->assertJsonPath('data.0.hasPhoto', false);
        $this->resolve('RENTER')->assertOk();
        $this->assertOutcome([RentalStatus::BATAL_NO_SHOW, 200_000, 100_000]);
    }
}
