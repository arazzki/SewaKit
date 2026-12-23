<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Events\RentalStatusChanged;
use App\Models\Rental;
use Illuminate\Console\Scheduling\Event as ScheduledEvent;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use RuntimeException;
use Tests\TestCase;

class CancelExpiredRentalsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2027-01-04 03:00:00');
    }

    private function assertAutoCancelled(Rental $rental, string $reason): void
    {
        $rental->refresh();

        $this->assertSame(RentalStatus::BATAL_OTOMATIS_SISTEM, $rental->status);
        $this->assertSame('SYSTEM', $rental->cancelled_by);
        $this->assertSame($reason, $rental->cancel_reason);
        $this->assertTrue($rental->cancelled_at->equalTo(now()));
        $this->assertSame(0, $rental->refund_amount);
        $this->assertSame(0, $rental->owner_compensation);
    }

    public function test_cancels_unanswered_requests(): void
    {
        $rental = Rental::factory()->create(['hold_expires_at' => now()]);

        $this->artisan('rentals:cancel-expired')->expectsOutput('Sewa dibatalkan otomatis: 1.')->assertSuccessful();

        $this->assertAutoCancelled($rental, 'Pemilik tidak merespons dalam 24 jam.');
    }

    public function test_cancels_unpaid_rentals(): void
    {
        $rental = Rental::factory()->approved()->create(['payment_expires_at' => now()]);

        $this->artisan('rentals:cancel-expired')->assertSuccessful();

        $this->assertAutoCancelled($rental, 'Batas waktu pembayaran terlewati.');
    }

    public function test_leaves_other_rentals_alone(): void
    {
        $expired = now()->subDay();
        $pending = Rental::factory()->create();
        // hold_expires_at lama tetap tersimpan setelah disetujui.
        $approved = Rental::factory()->approved()->create(['hold_expires_at' => $expired]);
        $paid = Rental::factory()->paid()->create(['hold_expires_at' => $expired, 'payment_expires_at' => $expired]);

        $this->artisan('rentals:cancel-expired')->expectsOutput('Sewa dibatalkan otomatis: 0.');

        $this->assertSame(RentalStatus::MENUNGGU_PERSETUJUAN, $pending->fresh()->status);
        $this->assertSame(RentalStatus::DISETUJUI_MENUNGGU_BAYAR, $approved->fresh()->status);
        $this->assertSame(RentalStatus::SIAP_COD, $paid->fresh()->status);
    }

    public function test_running_twice_cancels_once(): void
    {
        Event::fake([RentalStatusChanged::class]);
        Rental::factory()->create(['hold_expires_at' => now()]);

        $this->artisan('rentals:cancel-expired');
        $this->artisan('rentals:cancel-expired');

        Event::assertDispatchedTimes(RentalStatusChanged::class, 1);
    }

    public function test_failing_listener_does_not_stop_the_rest(): void
    {
        Rental::factory()->count(2)->create(['hold_expires_at' => now()]);
        Event::listen(RentalStatusChanged::class, fn () => throw new RuntimeException('listener rusak'));

        $this->artisan('rentals:cancel-expired')->assertSuccessful();

        $this->assertSame(2, Rental::where('status', RentalStatus::BATAL_OTOMATIS_SISTEM)->count());
    }

    public function test_is_scheduled_every_minute(): void
    {
        $event = collect(app(Schedule::class)->events())
            ->first(fn (ScheduledEvent $e) => str_contains($e->command ?? '', 'rentals:cancel-expired'));

        $this->assertSame('* * * * *', $event?->expression);
    }
}
