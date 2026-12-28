<?php

namespace Tests\Feature;

use App\Contracts\RentalDirectory;
use App\Enums\RentalStatus;
use App\Models\Item;
use App\Models\Notification;
use App\Models\Rental;
use App\Models\Review;
use App\Models\User;
use App\Services\NoShowService;
use App\Services\NotificationService;
use App\Services\RentalBookingService;
use App\Services\RentalCancellationService;
use Carbon\CarbonImmutable;
use Database\Seeders\ReviewNotificationSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Mockery\MockInterface;
use RuntimeException;
use Tests\TestCase;

/** Sambungan sewa (fitur 7 & 8) ke ulasan dan notifikasi (fitur 11 & 12). */
class RentalIntegrationTest extends TestCase
{
    use RefreshDatabase;

    private function directory(): RentalDirectory
    {
        return app(RentalDirectory::class);
    }

    /** @param  list<'owner'|'renter'>  $parties  Tepat pihak-pihak ini yang menerima, masing-masing sekali. */
    private function assertNotified(Rental $rental, string $title, array $parties, ?string $contains = null): void
    {
        $sent = Notification::where('rental_id', $rental->id)->get();

        $this->assertEqualsCanonicalizing(
            array_map(fn (string $party) => $rental->{"{$party}_id"}, $parties),
            $sent->pluck('user_id')->all(),
        );
        $this->assertSame([$title], $sent->pluck('title')->unique()->values()->all());
        if ($contains !== null) {
            $sent->each(fn (Notification $n) => $this->assertStringContainsString($contains, $n->message));
        }
    }

    public function test_directory_maps_rental(): void
    {
        $done = Rental::factory()->create(['status' => RentalStatus::SELESAI, 'item_id' => 7, 'end_date' => '2027-01-12']);
        $info = $this->directory()->find($done->id);

        $this->assertSame(
            [$done->id, 7, 'ESP32 DevKit V1', $done->owner_id, $done->renter_id, '2027-01-12', true],
            [$info->id, $info->itemId, $info->itemName, $info->ownerId, $info->renterId, $info->endDate->toDateString(), $info->isCompleted],
        );
        $this->assertFalse($this->directory()->find(Rental::factory()->paid()->create()->id)->isCompleted);
        $this->assertNull($this->directory()->find(9999));
    }

    public function test_active_rentals_are_only_disewa(): void
    {
        $make = fn (RentalStatus $status, string $end) => Rental::factory()->create(['status' => $status, 'end_date' => $end])->id;
        $ending = $make(RentalStatus::DISEWA, '2027-01-12');
        $late = $make(RentalStatus::DISEWA, '2027-01-11');
        foreach ([RentalStatus::SIAP_COD, RentalStatus::SELESAI, RentalStatus::MENUNGGU_KONFIRMASI_PENGEMBALIAN] as $status) {
            $make($status, '2027-01-12');
            $make($status, '2027-01-11');
        }
        $date = CarbonImmutable::parse('2027-01-12', 'Asia/Jakarta');

        $this->assertSame([$ending], collect($this->directory()->activeEndingOn($date))->pluck('id')->all());
        $this->assertSame([$late], collect($this->directory()->activeEndedBefore($date))->pluck('id')->all());
    }

    public function test_request_notifies_owner(): void
    {
        $rental = app(RentalBookingService::class)->request(
            User::factory()->create(['name' => 'Budi']),
            Item::factory()->create(['name' => 'ESP32']),
            now()->addDays(2)->toDateString(),
            now()->addDays(3)->toDateString(),
            CarbonImmutable::now()->addDays(2),
            'TULT',
            'Praktikum',
        );

        $this->assertNotified($rental, 'Pengajuan Sewa Baru', ['owner'], 'Budi mengajukan sewa ESP32');
    }

    public function test_approval_and_rejection_notify_renter(): void
    {
        [$approved, $rejected] = Rental::factory()->count(2)->create()->all();

        app(RentalBookingService::class)->approve($approved->id);
        app(RentalBookingService::class)->reject($rejected->id, 'Alat diservis');

        $this->assertNotified($approved, 'Pengajuan Disetujui', ['renter']);
        $this->assertNotified($rejected, 'Pengajuan Ditolak', ['renter'], 'Alat diservis');
    }

    public function test_every_cancellation_notifies_both_parties(): void
    {
        Storage::fake('local');
        $service = app(RentalCancellationService::class);
        $manual = Rental::factory()->create();
        $expired = Rental::factory()->create(['hold_expires_at' => now()->subMinute()]);
        $noShow = Rental::factory()->paid()->create(['cod_at' => now()->subHour()]);

        $service->cancel($manual->id, $manual->renter, 'Praktikum diundur');
        $service->cancelExpired();
        app(NoShowService::class)->report($noShow->id, $noShow->owner, UploadedFile::fake()->create('lokasi.png', 1), 'Ditunggu di lobi.');
        $this->assertNotified($noShow, 'Anda Dilaporkan Tidak Hadir', ['renter']);
        Notification::where('rental_id', $noShow->id)->delete();
        $this->travel(NoShowService::OBJECTION_HOURS)->hours();
        app(NoShowService::class)->settleOverdue();

        $this->assertNotified($manual, 'Sewa Dibatalkan', ['owner', 'renter'], 'Praktikum diundur');
        $this->assertNotified($expired, 'Sewa Dibatalkan', ['owner', 'renter'], 'Pemilik tidak merespons dalam 24 jam.');
        $this->assertNotified($noShow, 'Sewa Dibatalkan', ['owner', 'renter'], 'Penyewa dilaporkan tidak datang saat COD. Ditunggu di lobi.');
    }

    /** Fitur 9 yang mengirim "Pembayaran Diterima". */
    public function test_payment_sends_nothing_here(): void
    {
        app(RentalBookingService::class)->markPaid(Rental::factory()->approved()->create()->id);

        $this->assertDatabaseCount('notifications', 0);
    }

    public function test_notification_failure_does_not_break_the_action(): void
    {
        $this->mock(NotificationService::class, fn (MockInterface $mock) => $mock
            ->shouldReceive('rentalApproved')->once()->andThrow(new RuntimeException('tabel notifikasi rusak')));
        $rental = Rental::factory()->create();

        $this->actingAs($rental->owner)->postJson("/api/rentals/{$rental->id}/approve")->assertOk();
    }

    public function test_seeder_creates_reviewable_rental_and_can_run_twice(): void
    {
        $this->seed(ReviewNotificationSeeder::class);
        $this->seed(ReviewNotificationSeeder::class);

        $this->assertDatabaseCount('rentals', 4);
        $this->assertDatabaseCount('reviews', 2);
        // Sewa contoh harus menunjuk barang katalog sungguhan milik pemilik yang sama.
        Rental::all()->each(function (Rental $rental): void {
            $item = Item::findOrFail($rental->item_id);
            $this->assertSame([$item->owner_id, $item->name], [$rental->owner_id, $rental->item_name]);
        });
        $open = Rental::where('status', RentalStatus::SELESAI)
            ->whereNotIn('id', Review::pluck('rental_id'))->sole();

        $this->actingAs($open->renter)
            ->postJson('/api/reviews', ['rental_id' => $open->id, 'rating' => 5, 'comment' => 'Mantap'])
            ->assertCreated();
    }
}
