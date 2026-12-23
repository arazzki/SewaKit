<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Events\RentalStatusChanged;
use App\Exceptions\RentalConflictException;
use App\Models\Rental;
use App\Models\User;
use App\Services\RentalBookingService;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Sleep;
use Tests\TestCase;

class RentalApprovalTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2027-01-04 03:00:00');
    }

    private function act(Rental $rental, string $action, array $body = [], ?User $as = null)
    {
        return $this->actingAs($as ?? $rental->owner)->postJson("/api/rentals/{$rental->id}/{$action}", $body);
    }

    private function assertPaymentRefused(Rental $rental): void
    {
        $before = $rental->status;

        try {
            app(RentalBookingService::class)->markPaid($rental->id);
            $this->fail('markPaid seharusnya ditolak.');
        } catch (RentalConflictException) {
            $this->assertSame($before, $rental->fresh()->status);
            $this->assertNull($rental->fresh()->paid_at);
        }
    }

    public function test_owner_approves(): void
    {
        Event::fake([RentalStatusChanged::class]);
        $rental = Rental::factory()->create();

        $this->act($rental, 'approve')
            ->assertOk()
            ->assertJsonPath('data.status', 'DISETUJUI_MENUNGGU_BAYAR')
            ->assertJsonPath('data.paymentExpiresAt', '2027-01-04T05:00:00+00:00');

        Event::assertDispatched(fn (RentalStatusChanged $e) => $e->from === RentalStatus::MENUNGGU_PERSETUJUAN);
    }

    public function test_payment_deadline_never_passes_cod_time(): void
    {
        $rental = Rental::factory()->create(['cod_at' => now()->addHour()]);

        $this->act($rental, 'approve')->assertJsonPath('data.paymentExpiresAt', '2027-01-04T04:00:00+00:00');
    }

    public function test_cannot_approve_after_hold_expired(): void
    {
        $rental = Rental::factory()->create(['hold_expires_at' => now()->subMinute()]);

        $this->act($rental, 'approve')->assertConflict();
        $this->assertSame(RentalStatus::MENUNGGU_PERSETUJUAN, $rental->fresh()->status);
    }

    public function test_cannot_approve_after_cod_time(): void
    {
        $rental = Rental::factory()->create(['cod_at' => now()->subMinute()]);

        $this->act($rental, 'approve')->assertConflict();
        $this->assertSame(RentalStatus::MENUNGGU_PERSETUJUAN, $rental->fresh()->status);
    }

    public function test_only_the_owner_decides(): void
    {
        $rental = Rental::factory()->create();

        foreach (['approve', 'reject'] as $action) {
            $this->act($rental, $action, as: $rental->renter)->assertForbidden();
            $this->act($rental, $action, as: User::factory()->create())->assertNotFound();
        }
        $this->assertSame(RentalStatus::MENUNGGU_PERSETUJUAN, $rental->fresh()->status);
    }

    public function test_owner_rejects_with_reason(): void
    {
        $this->act(Rental::factory()->create(), 'reject', ['reason' => 'Alat sedang diservis.'])
            ->assertOk()
            ->assertJsonPath('data.status', 'DITOLAK')
            ->assertJsonPath('data.rejectReason', 'Alat sedang diservis.');
    }

    public function test_reject_without_reason_uses_default(): void
    {
        $this->act(Rental::factory()->create(), 'reject')
            ->assertJsonPath('data.rejectReason', 'Jadwal pemilik berhalangan.');
    }

    public function test_cannot_approve_rejected_rental(): void
    {
        $this->act(Rental::factory()->create(['status' => RentalStatus::DITOLAK]), 'approve')
            ->assertConflict()
            ->assertJsonPath('message', 'Status sewa sudah berubah. Muat ulang halaman.');
    }

    /** Tanpa kunci barang, pengajuan baru bisa menyelip tepat saat batas waktu dan jadwal terisi ganda. */
    public function test_approval_waits_for_item_lock(): void
    {
        Sleep::fake(syncWithCarbon: true);
        $rental = Rental::factory()->create(['item_id' => 7]);
        Cache::lock('rental-item:7', 60)->get();

        $this->act($rental, 'approve')->assertConflict();
        $this->assertSame(RentalStatus::MENUNGGU_PERSETUJUAN, $rental->fresh()->status);
    }

    /** Bukan RentalConflictException: pemanggil harus mencoba lagi, bukan mengembalikan uang. */
    public function test_payment_during_item_lock_asks_for_retry(): void
    {
        Sleep::fake(syncWithCarbon: true);
        $rental = Rental::factory()->approved()->create(['item_id' => 7]);
        Cache::lock('rental-item:7', 60)->get();

        $this->expectException(LockTimeoutException::class);

        app(RentalBookingService::class)->markPaid($rental->id);
    }

    public function test_mark_paid(): void
    {
        $rental = app(RentalBookingService::class)->markPaid(Rental::factory()->approved()->create()->id);

        $this->assertSame(RentalStatus::SIAP_COD, $rental->fresh()->status);
        $this->assertTrue($rental->fresh()->paid_at->equalTo(now()));
    }

    public function test_mark_paid_twice_is_harmless(): void
    {
        Event::fake([RentalStatusChanged::class]);
        $id = Rental::factory()->approved()->create()->id;

        app(RentalBookingService::class)->markPaid($id);
        $again = app(RentalBookingService::class)->markPaid($id);

        $this->assertSame($id, $again->id);
        Event::assertDispatchedTimes(RentalStatusChanged::class, 1);
    }

    public function test_repeated_webhook_after_cancelling_paid_rental_is_harmless(): void
    {
        $rental = Rental::factory()->paid()->create(['status' => RentalStatus::DIBATALKAN_MANUAL]);

        $result = app(RentalBookingService::class)->markPaid($rental->id);

        $this->assertSame(RentalStatus::DIBATALKAN_MANUAL, $result->status);
    }

    public function test_mark_paid_after_cancellation_throws(): void
    {
        $this->assertPaymentRefused(
            Rental::factory()->approved()->create(['status' => RentalStatus::BATAL_OTOMATIS_SISTEM])
        );
    }

    public function test_mark_paid_after_deadline_throws(): void
    {
        $this->assertPaymentRefused(
            Rental::factory()->approved()->create(['payment_expires_at' => now()->subMinute()])
        );
    }
}
