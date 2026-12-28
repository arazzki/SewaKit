<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Models\Rental;
use App\Models\User;
use App\Services\NoShowService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use RuntimeException;
use Tests\TestCase;

class RentalNoShowTest extends TestCase
{
    use RefreshDatabase;

    private Rental $rental;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');
        $this->travelTo('2027-01-10 06:30:00');
        $this->rental = Rental::factory()->paid()->create(['cod_at' => now()->subMinutes(30)]);
    }

    /** PNG 1x1. fake()->image() butuh ekstensi GD yang tidak ada di image Docker. */
    private function photo(): UploadedFile
    {
        return UploadedFile::fake()->createWithContent('lokasi.png', base64_decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
        ));
    }

    private function report(User $as, array $body = []): TestResponse
    {
        return $this->actingAs($as)->postJson(
            "/api/rentals/{$this->rental->id}/no-show",
            [...['photo' => $this->photo()], ...$body],
        );
    }

    /** Tanpa bantahan, uangnya dibagi setelah 24 jam. */
    private function assertSettledAs(int $refund, int $ownerShare): void
    {
        $this->assertNull($this->rental->fresh()->refund_amount);
        $this->travel(24)->hours();
        $this->artisan('rentals:settle-overdue')->assertSuccessful();

        $rental = $this->rental->fresh();
        $this->assertSame(
            [RentalStatus::BATAL_NO_SHOW, 'SYSTEM', $refund, $ownerShare],
            [$rental->status, $rental->cancelled_by, $rental->refund_amount, $rental->owner_compensation],
        );
    }

    public function test_owner_reports_absent_renter(): void
    {
        $this->report($this->rental->owner, ['notes' => 'Sudah ditunggu di lobi.'])
            ->assertOk()
            ->assertJsonPath('data.status', 'LAPORAN_NO_SHOW')
            ->assertJsonPath('data.noShowParty', 'RENTER')
            ->assertJsonPath('data.cancelReason', 'Sudah ditunggu di lobi.');
        $this->assertSettledAs(200_000, 100_000);

        Storage::disk('local')->assertExists($this->rental->fresh()->no_show_photo_path);
    }

    public function test_renter_reports_absent_owner(): void
    {
        $this->report($this->rental->renter)
            ->assertOk()
            ->assertJsonPath('data.noShowParty', 'OWNER');
        $this->assertSettledAs(300_000, 0);
    }

    public function test_cannot_report_before_30_minutes(): void
    {
        $this->travel(-1)->minutes();

        $this->report($this->rental->owner)->assertConflict();
        $this->assertSame(RentalStatus::SIAP_COD, $this->rental->fresh()->status);
        $this->assertSame([], Storage::disk('local')->allFiles());
    }

    public function test_photo_is_required(): void
    {
        $this->report($this->rental->owner, ['photo' => null])->assertJsonValidationErrorFor('photo');
        $this->report($this->rental->owner, ['photo' => UploadedFile::fake()->create('shell.php', 1, 'text/x-php')])
            ->assertJsonValidationErrorFor('photo');
    }

    public function test_only_paid_rentals(): void
    {
        $this->rental->update(['status' => RentalStatus::DISETUJUI_MENUNGGU_BAYAR]);

        $this->report($this->rental->owner)->assertConflict();
    }

    public function test_second_report_is_rejected(): void
    {
        $this->report($this->rental->owner)->assertOk();
        $this->report($this->rental->renter)->assertConflict();

        $this->assertSame('RENTER', $this->rental->fresh()->no_show_party);
        $this->assertCount(1, Storage::disk('local')->allFiles());
    }

    public function test_failed_upload_does_not_settle_the_rental(): void
    {
        $photo = new class($this->photo()->getPathname(), 'lokasi.png') extends UploadedFile
        {
            public function store($path = '', $options = []): false
            {
                return false;
            }
        };

        try {
            app(NoShowService::class)->report($this->rental->id, $this->rental->owner, $photo, null);
            $this->fail('Laporan tanpa foto tersimpan seharusnya gagal.');
        } catch (RuntimeException $e) {
            $this->assertSame('Foto no-show gagal disimpan.', $e->getMessage());
        }
        $this->assertSame(RentalStatus::SIAP_COD, $this->rental->fresh()->status);
    }

    public function test_stranger_cannot_report(): void
    {
        $this->report(User::factory()->create())->assertNotFound();
    }
}
