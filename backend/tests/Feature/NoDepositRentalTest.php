<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Models\Handover;
use App\Models\HandoverPhoto;
use App\Models\Item;
use App\Models\Notification;
use App\Models\Rental;
use App\Models\User;
use App\Services\RentalBookingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Sewa tanpa deposit. Arduino 4 hari x Rp10.000, nilai barang Rp250.000, batas kembali 15 Januari. */
class NoDepositRentalTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private User $renter;

    private Item $item;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake(HandoverPhoto::DISK);
        $this->travelTo('2027-01-10 03:00:00');
        $this->owner = User::factory()->create();
        $this->renter = User::factory()->create();
        $this->item = $this->freeItem();
    }

    private function freeItem(array $attributes = []): Item
    {
        return Item::factory()->create([
            'owner_id' => $this->owner->id, 'price_per_day' => 10_000, 'deposit' => 0, 'item_value' => 250_000, ...$attributes,
        ]);
    }

    private function book(array $body = [], ?Item $item = null, ?User $as = null): TestResponse
    {
        return $this->actingAs($as ?? $this->renter)->postJson('/api/rentals', [
            'item' => ($item ?? $this->item)->slug,
            'start_date' => '2027-01-12',
            'end_date' => '2027-01-15',
            'cod_time' => '13:00',
            'cod_location' => 'Lobi TULT',
            'purpose_note' => 'Praktikum',
            'agreed_fine_limit' => 250_000,
            ...$body,
        ]);
    }

    private function step(Rental $rental, User $as, string $path, array $body = []): TestResponse
    {
        $handover = Handover::where('rental_id', $rental->id)->sole();

        return $this->actingAs($as)->postJson("/api/handovers/{$handover->id}/{$path}", $body);
    }

    private function checklist(string $condition = 'BAIK'): array
    {
        return [
            'entries' => [['component_id' => 'unit', 'condition' => $condition, 'note' => 'Catatan']],
            'photos' => [UploadedFile::fake()->create('barang.jpg', 100, 'image/jpeg')],
        ];
    }

    /** Dari pengajuan sampai barang di tangan penyewa. */
    private function rented(array $body = [], ?Item $item = null): Rental
    {
        $this->travelTo('2027-01-10 03:00:00');
        $id = $this->book($body, $item)->assertCreated()->json('data.id');
        $bookings = app(RentalBookingService::class);
        $bookings->approve($id);
        $rental = $bookings->markPaid($id);

        $this->travelTo('2027-01-12 06:10:00');
        $this->step($rental, $this->renter, 'pickup/checklist', $this->checklist())->assertOk();
        $this->step($rental, $this->owner, 'pickup/confirm', ['code' => Handover::where('rental_id', $id)->sole()->code])->assertOk();

        return $rental;
    }

    private function returned(Rental $rental, string $condition = 'BAIK', string $at = '2027-01-15 06:00:00'): TestResponse
    {
        $this->travelTo($at);

        return $this->step($rental, $this->owner, 'return/checklist', $this->checklist($condition))->assertOk();
    }

    /** @return array<string, array{string, string, int}> */
    public static function returns(): array
    {
        return [
            'normal' => ['BAIK', '2027-01-15 06:00:00', 0],
            'telat 2 hari' => ['BAIK', '2027-01-17 06:00:00', 20_000],
            'rusak' => ['RUSAK', '2027-01-15 06:00:00', 125_000],
            'hilang' => ['HILANG', '2027-01-15 06:00:00', 250_000],
            'hilang dan telat tetap sebatas nilai barang' => ['HILANG', '2027-01-20 06:00:00', 250_000],
        ];
    }

    #[DataProvider('returns')]
    public function test_fine_is_limited_by_the_item_value(string $condition, string $at, int $fine): void
    {
        $rental = $this->rented();
        $this->returned($rental, $condition, $at)
            ->assertJsonPath('data.fineLimit', 250_000)
            ->assertJsonPath('data.fineAmount', $fine)
            ->assertJsonPath('data.depositRefund', 0);

        $this->step($rental, $this->renter, 'return/confirm')->assertOk()->assertJsonPath('data.depositRefund', 0);

        // Uang sewa langsung untuk pemilik, dan tidak ada yang bisa dikembalikan ke penyewa.
        $rental = $rental->fresh();
        $this->assertSame([RentalStatus::SELESAI, 0, 40_000], [$rental->status, $rental->refund_amount, $rental->owner_compensation]);
        $this->assertSame(40_000, $this->owner->wallet->balance);
        $this->assertStringNotContainsString('-', Notification::latest('id')->first()->message);
    }

    public function test_renter_pays_only_the_rent_up_front(): void
    {
        $this->book()->assertCreated()
            ->assertJsonPath('data.rentalCost', 40_000)
            ->assertJsonPath('data.depositAmount', 0)
            ->assertJsonPath('data.fineLimit', 250_000);
    }

    public function test_renter_must_agree_to_the_current_limit(): void
    {
        $this->book(['agreed_fine_limit' => null])->assertJsonValidationErrors(['agreed_fine_limit' => 'Setujui dulu batas dendanya.']);

        // Pemilik mengubah nilainya setelah penyewa membuka form.
        $this->item->update(['item_value' => 300_000]);
        $this->book()->assertJsonValidationErrors('agreed_fine_limit');
        $this->book(['agreed_fine_limit' => 300_000])->assertCreated()->assertJsonPath('data.fineLimit', 300_000);
    }

    public function test_deposit_rental_needs_no_agreement_and_keeps_the_deposit_as_limit(): void
    {
        $item = $this->freeItem(['deposit' => 100_000, 'item_value' => 500_000]);

        $this->book(['agreed_fine_limit' => null], $item)->assertCreated()->assertJsonPath('data.fineLimit', 100_000);
    }

    /** Barang lama dengan deposit Rp0 yang nilainya belum diisi: sama seperti sebelumnya. */
    public function test_old_free_item_still_cannot_be_fined(): void
    {
        $rental = $this->rented(['agreed_fine_limit' => null], $this->freeItem(['item_value' => null]));

        $this->returned($rental, 'HILANG', '2027-01-20 06:00:00')->assertJsonPath('data.fineLimit', 0)->assertJsonPath('data.fineAmount', 0);
        $this->step($rental, $this->renter, 'return/confirm')->assertOk();
        $this->assertSame([0, 40_000], [$rental->fresh()->refund_amount, $rental->fresh()->owner_compensation]);
    }

    public function test_changing_the_item_does_not_change_a_running_rental(): void
    {
        $rental = $this->rented();
        $this->item->update(['item_value' => 1_000_000, 'deposit' => 200_000]);

        $this->returned($rental, 'HILANG')->assertJsonPath('data.fineAmount', 250_000);
    }

    /** Supaya satu akun tidak bisa membawa banyak barang sekaligus. */
    public function test_renter_has_at_most_two_unfinished_free_rentals(): void
    {
        $first = $this->book()->assertCreated()->json('data.id');
        $this->book(item: $this->freeItem())->assertCreated();

        $this->book(item: $this->freeItem())->assertConflict()
            ->assertJsonPath('message', 'Anda sudah punya 2 sewa tanpa deposit yang belum berakhir. Selesaikan salah satunya dulu.');
        // Berdeposit tetap boleh, dan penyewa lain tidak terpengaruh.
        $this->book(item: $this->freeItem(['deposit' => 50_000]))->assertCreated();
        $this->book(item: $this->freeItem(), as: User::factory()->create())->assertCreated();

        $this->actingAs($this->owner)->postJson("/api/rentals/{$first}/reject")->assertOk();
        $this->book(item: $this->freeItem())->assertCreated();
    }

    public function test_every_unfinished_stage_counts_towards_the_limit(): void
    {
        foreach (RentalStatus::cases() as $status) {
            $renter = User::factory()->create();
            Rental::factory()->count(2)->create(['renter_id' => $renter->id, 'deposit_amount' => 0, 'status' => $status, 'item_id' => 999]);
            $isOver = in_array($status, [RentalStatus::DITOLAK, RentalStatus::SELESAI, ...RentalStatus::CANCELLED], true);

            $response = $this->book(item: $this->freeItem(), as: $renter);
            $this->assertSame($isOver ? 201 : 409, $response->status(), $status->value);
        }
    }

    /** Admin bisa menurunkan denda kalau nilai barangnya dilebih-lebihkan. */
    public function test_admin_decides_between_zero_and_the_limit(): void
    {
        $rental = $this->rented();
        $this->returned($rental, 'HILANG');
        $this->step($rental, $this->renter, 'return/dispute', ['reason' => 'Harga aslinya jauh lebih murah.'])->assertOk();
        $url = '/api/admin/disputes/'.Handover::where('rental_id', $rental->id)->sole()->id.'/resolve';
        $this->actingAs(User::factory()->create(['role' => 'admin']));

        $this->postJson($url, ['fine_amount' => 250_001, 'note' => 'x'])->assertJsonValidationErrors('fine_amount');
        $this->postJson($url, ['fine_amount' => 100_000, 'note' => 'Harga pasaran Rp100.000.'])
            ->assertOk()->assertJsonPath('data.fineAmount', 100_000)->assertJsonPath('data.depositRefund', 0);
        $this->assertSame([0, 40_000], [$rental->fresh()->refund_amount, $rental->fresh()->owner_compensation]);
    }
}
