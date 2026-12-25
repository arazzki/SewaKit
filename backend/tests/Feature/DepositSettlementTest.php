<?php

namespace Tests\Feature;

use App\Enums\HandoverStatus;
use App\Enums\RentalStatus;
use App\Models\Handover;
use App\Models\HandoverPhoto;
use App\Models\Item;
use App\Models\Notification;
use App\Models\Payment;
use App\Models\Rental;
use App\Models\User;
use App\Services\RentalBookingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Fitur 10: denda, pengembalian deposit, dan keputusan sengketa. Sewa 50.000/hari, deposit 200.000. */
class DepositSettlementTest extends TestCase
{
    use RefreshDatabase;

    private Rental $rental;

    private Handover $handover;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake(HandoverPhoto::DISK);
        config(['services.xendit.secret_key' => 'kunci-tes', 'services.xendit.base_url' => 'https://xendit.test']);
        Http::preventStrayRequests();
        Http::fake(['xendit.test/refunds' => Http::response(['id' => 'rfd-1', 'status' => 'PENDING'])]);

        $this->travelTo('2027-01-10 03:00:00');
        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->rental = Rental::factory()->approved()->create([
            'item_id' => Item::factory()->create()->id,
            'start_date' => '2027-01-12',
            'end_date' => '2027-01-13',
            'cod_at' => '2027-01-12 06:00:00',
        ]);
        Payment::create([
            'rental_id' => $this->rental->id,
            'external_id' => 'sewakit-tes',
            'xendit_invoice_id' => 'inv-1',
            'rental_amount' => 100_000,
            'deposit_amount' => 200_000,
            'total_amount' => 300_000,
            'status' => Payment::STATUS_PAID,
        ]);
        app(RentalBookingService::class)->markPaid($this->rental->id);
        $this->handover = Handover::where('rental_id', $this->rental->id)->firstOrFail();
    }

    private function step(User $as, string $path, array $body = []): TestResponse
    {
        return $this->actingAs($as)->postJson("/api/handovers/{$this->handover->id}/{$path}", $body);
    }

    private function checklist(string $condition): array
    {
        return [
            'entries' => [['component_id' => 'unit', 'condition' => $condition, 'note' => 'catatan']],
            'photos' => [UploadedFile::fake()->create('barang.jpg', 200, 'image/jpeg')],
        ];
    }

    /** Barang diambil 12 Januari dan dikembalikan pada tanggal ini. Jatuh temponya 13 Januari. */
    private function returnItem(string $date = '2027-01-13', string $condition = 'BAIK', string $pickupCondition = 'BAIK'): TestResponse
    {
        $this->travelTo('2027-01-12 06:10:00');
        $this->step($this->rental->renter, 'pickup/checklist', $this->checklist($pickupCondition))->assertOk();
        $this->step($this->rental->owner, 'pickup/confirm', ['code' => $this->handover->code])->assertOk();
        $this->travelTo("{$date} 06:00:00");

        return $this->step($this->rental->owner, 'return/checklist', $this->checklist($condition))->assertOk();
    }

    private function dispute(): void
    {
        $this->returnItem(condition: 'RUSAK');
        $this->step($this->rental->renter, 'return/dispute', ['reason' => 'Sudah rusak sejak awal.'])->assertOk();
    }

    private function resolve(int $fine, ?User $as = null, string $note = 'Kerusakan ringan.'): TestResponse
    {
        return $this->actingAs($as ?? $this->admin)
            ->postJson("/api/admin/disputes/{$this->handover->id}/resolve", ['fine_amount' => $fine, 'note' => $note]);
    }

    private function assertSettled(int $refund, int $ownerShare): void
    {
        $rental = $this->rental->fresh();
        $this->assertSame(
            [RentalStatus::SELESAI, $refund, $ownerShare],
            [$rental->status, (int) $rental->refund_amount, (int) $rental->owner_compensation],
        );
        $this->assertSame(300_000, $refund + $ownerShare);
        $this->assertSame($ownerShare, $rental->owner->wallet->balance);

        $this->artisan('payments:reconcile')->assertSuccessful();
        $this->artisan('payments:reconcile')->assertSuccessful();
        $sent = Http::recorded(fn (Request $r) => str_ends_with($r->url(), '/refunds'))->map(fn ($pair) => $pair[0]['amount'])->values()->all();
        $this->assertSame($refund > 0 ? [$refund] : [], $sent);
    }

    public function test_good_return_gives_full_deposit_back(): void
    {
        $this->returnItem()->assertJsonPath('data.fineAmount', 0)->assertJsonPath('data.depositRefund', 200_000);
        $this->assertNull($this->rental->fresh()->refund_amount);

        $this->step($this->rental->renter, 'return/confirm')->assertOk();

        $this->assertSettled(200_000, 100_000);
    }

    public function test_late_and_damaged_return_is_fined(): void
    {
        $this->returnItem('2027-01-14', 'RUSAK')
            ->assertJsonPath('data.lateFine', 50_000)
            ->assertJsonPath('data.damageFine', 100_000)
            ->assertJsonPath('data.fineAmount', 150_000)
            ->assertJsonPath('data.depositRefund', 50_000);

        $this->step($this->rental->renter, 'return/confirm')->assertOk();

        $this->assertSettled(50_000, 250_000);
        $this->assertStringContainsString('Rp50.000', Notification::where('user_id', $this->rental->renter_id)->where('title', 'Deposit dikembalikan')->sole()->message);
    }

    public function test_fine_never_exceeds_deposit(): void
    {
        $this->returnItem('2027-01-23', 'RUSAK')->assertJsonPath('data.fineAmount', 200_000);
        $this->step($this->rental->renter, 'return/confirm')->assertOk();

        $this->assertSettled(0, 300_000);
    }

    public function test_lost_item_takes_whole_deposit(): void
    {
        $this->returnItem(condition: 'HILANG')->assertJsonPath('data.damageFine', 200_000);
    }

    public function test_damage_recorded_at_pickup_is_not_fined(): void
    {
        $this->returnItem(condition: 'RUSAK', pickupCondition: 'RUSAK')->assertJsonPath('data.damageFine', 0);
    }

    public function test_fine_is_hidden_until_item_is_returned(): void
    {
        $this->actingAs($this->rental->renter)->getJson("/api/handovers/{$this->handover->id}")
            ->assertOk()
            ->assertJsonPath('data.fineAmount', null)
            ->assertJsonPath('data.depositRefund', null);
    }

    public function test_admin_decides_disputed_fine(): void
    {
        $this->dispute();
        $this->artisan('payments:reconcile')->assertSuccessful();
        Http::assertNothingSent();
        $this->assertNull($this->rental->fresh()->refund_amount);

        $this->resolve(30_000)
            ->assertOk()
            ->assertJsonPath('data.status', 'SELESAI')
            ->assertJsonPath('data.fineAmount', 30_000)
            ->assertJsonPath('data.resolutionNote', 'Kerusakan ringan.');

        $this->assertSame(HandoverStatus::Selesai, $this->handover->fresh()->status);
        $this->assertSettled(170_000, 130_000);
        $this->assertEqualsCanonicalizing(
            [$this->rental->renter_id, $this->rental->owner_id],
            Notification::where('title', 'Sengketa diputuskan')->pluck('user_id')->all(),
        );
        $this->resolve(0)->assertConflict();
    }

    public function test_only_neutral_admin_can_decide(): void
    {
        $this->dispute();

        $this->resolve(0, $this->rental->renter)->assertForbidden();
        $this->rental->owner->update(['role' => 'admin']);
        $this->resolve(200_000, $this->rental->owner->fresh())->assertForbidden();
        $this->assertSame(HandoverStatus::Sengketa, $this->handover->fresh()->status);
    }

    public function test_decision_is_validated(): void
    {
        $this->resolve(0)->assertConflict();
        $this->dispute();

        $this->resolve(200_001)->assertUnprocessable()->assertJsonValidationErrors('fine_amount');
        $this->resolve(-1)->assertUnprocessable();
        $this->resolve(0, note: '')->assertUnprocessable()->assertJsonValidationErrors('note');
    }

    public function test_admin_sees_disputes_and_their_photos_only(): void
    {
        $photoUrl = fn () => "/api/handovers/{$this->handover->id}/photos/".HandoverPhoto::firstOrFail()->id;

        $this->returnItem(condition: 'RUSAK');
        $this->actingAs($this->admin)->getJson('/api/admin/disputes')->assertOk()->assertJsonCount(0, 'data');
        $this->get($photoUrl())->assertNotFound();

        $this->step($this->rental->renter, 'return/dispute', ['reason' => 'Sudah rusak sejak awal.'])->assertOk();
        $this->actingAs($this->admin)->getJson('/api/admin/disputes')
            ->assertOk()
            ->assertJsonPath('data.0.id', $this->handover->id)
            ->assertJsonPath('data.0.disputeReason', 'Sudah rusak sejak awal.')
            ->assertJsonPath('data.0.handoverCode', null);
        $this->get($photoUrl())->assertOk();

        $this->actingAs($this->rental->renter)->getJson('/api/admin/disputes')->assertForbidden();
        $this->actingAs(User::factory()->create())->get($photoUrl())->assertNotFound();
    }
}
