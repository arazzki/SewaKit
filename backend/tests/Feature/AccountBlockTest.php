<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Mail\NotificationMail;
use App\Models\Handover;
use App\Models\HandoverChecklist;
use App\Models\Item;
use App\Models\Notification;
use App\Models\Rental;
use App\Models\Review;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Fitur 1: admin memblokir akun bermasalah. */
class AccountBlockTest extends TestCase
{
    use RefreshDatabase;

    private const REASON = 'Berulang kali tidak mengembalikan barang.';

    private User $admin;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->user = User::factory()->create(['name' => 'Rangga Pratama', 'email' => 'rangga@example.com', 'nim' => '103000111', 'password' => 'password123']);
    }

    private function block(?User $target = null, array $body = ['reason' => self::REASON], ?User $as = null): TestResponse
    {
        return $this->actingAs($as ?? $this->admin)->postJson('/api/admin/users/'.($target ?? $this->user)->id.'/block', $body);
    }

    private function unblock(): TestResponse
    {
        return $this->actingAs($this->admin)->postJson("/api/admin/users/{$this->user->id}/unblock");
    }

    private function login(string $password = 'password123'): TestResponse
    {
        return $this->postJson('/api/auth/login', ['login' => 'rangga@example.com', 'password' => $password]);
    }

    public function test_blocked_user_is_signed_out_and_cannot_sign_in(): void
    {
        $this->user->createToken('hp');

        $this->block()
            ->assertOk()
            ->assertJsonPath('data.blockedReason', self::REASON);

        $this->assertSame(0, $this->user->tokens()->count());
        $this->login()->assertUnprocessable()->assertJsonPath('errors.login.0', 'Akun ini diblokir admin. Alasan: '.self::REASON);
        $this->assertSame(0, $this->user->tokens()->count());
    }

    /** Status blokir tidak boleh terbaca oleh orang yang tidak tahu kata sandinya. */
    public function test_wrong_password_does_not_reveal_the_block(): void
    {
        $this->block();

        $this->login('salah-sandi')->assertJsonPath('errors.login.0', 'Email/NIM atau password salah.');
    }

    public function test_unblocked_user_can_sign_in_again(): void
    {
        $this->block();

        $this->unblock()->assertOk()->assertJsonPath('data.blockedAt', null)->assertJsonPath('data.blockedReason', null);
        $this->login()->assertOk()->assertJsonMissingPath('user.blocked_reason');
    }

    public function test_user_is_told_by_email(): void
    {
        Mail::fake();

        $this->block();
        $this->unblock();

        Mail::assertSent(NotificationMail::class, 2);
        $this->assertStringContainsString(self::REASON, Notification::where('user_id', $this->user->id)->orderBy('id')->first()->message);
    }

    public function test_items_of_a_blocked_owner_disappear_until_unblocked(): void
    {
        $item = Item::factory()->create(['owner_id' => $this->user->id]);
        Item::factory()->create(['category_id' => $item->category_id]);
        $renter = User::factory()->create();
        $request = fn () => $this->actingAs($renter)->postJson('/api/rentals', [
            'item' => $item->slug,
            'start_date' => now()->addDays(3)->toDateString(),
            'end_date' => now()->addDays(3)->toDateString(),
            'cod_time' => '10:00',
            'cod_location' => 'Lobi TULT',
            'purpose_note' => 'Praktikum',
        ]);

        $this->block();

        $this->getJson('/api/catalog/items')->assertJsonCount(1, 'data');
        $this->getJson('/api/catalog/categories')->assertJsonPath('data.0.itemCount', 1);
        $this->getJson("/api/catalog/items/{$item->slug}")->assertNotFound();
        $this->getJson("/api/catalog/items/{$item->slug}/availability?month=".now()->format('Y-m'))->assertNotFound();
        $request()->assertJsonValidationErrors('item');

        $this->unblock();

        $this->getJson("/api/catalog/items/{$item->slug}")->assertOk();
        $request()->assertCreated();
    }

    public function test_rentals_are_cancelled_until_the_item_is_checked(): void
    {
        $asOwner = Rental::factory()->create(['owner_id' => $this->user->id]);
        $asRenter = Rental::factory()->approved()->create(['renter_id' => $this->user->id]);
        $paid = Rental::factory()->paid()->create(['owner_id' => $this->user->id]);
        $checked = Rental::factory()->paid()->create(['owner_id' => $this->user->id]);
        Handover::factory()->create(['rental_id' => $checked->id, 'owner_id' => $this->user->id, 'renter_id' => $checked->renter_id])
            ->checklists()->create(['stage' => HandoverChecklist::STAGE_PICKUP, 'filled_by_id' => $checked->renter_id, 'entries' => []]);
        $running = Rental::factory()->paid()->create(['renter_id' => $this->user->id, 'status' => RentalStatus::DISEWA]);
        $other = Rental::factory()->create();

        $this->block();

        foreach ([$asOwner, $asRenter] as $rental) {
            $fresh = $rental->fresh();
            $this->assertSame(RentalStatus::BATAL_OTOMATIS_SISTEM, $fresh->status);
            $this->assertSame([Rental::SYSTEM, 0, 0], [$fresh->cancelled_by, $fresh->refund_amount, $fresh->owner_compensation]);
        }
        $this->assertSame('Akun pemilik diblokir admin.', $asOwner->fresh()->cancel_reason);
        $this->assertSame('Akun penyewa diblokir admin.', $asRenter->fresh()->cancel_reason);
        $this->assertTrue(Notification::where('user_id', $asOwner->renter_id)->exists());
        // Belum ketemu: uangnya kembali penuh, siapa pun yang diblokir.
        $this->assertSame(RentalStatus::BATAL_OTOMATIS_SISTEM, $paid->fresh()->status);
        $this->assertSame([300_000, 0], [$paid->fresh()->refund_amount, $paid->fresh()->owner_compensation]);
        $this->assertTrue(Notification::where('user_id', $paid->renter_id)->exists());
        // Barangnya mungkin sudah berpindah tangan, jadi tetap berjalan.
        $this->assertSame(RentalStatus::SIAP_COD, $checked->fresh()->status);
        $this->assertSame(RentalStatus::DISEWA, $running->fresh()->status);
        $this->assertSame(RentalStatus::MENUNGGU_PERSETUJUAN, $other->fresh()->status);
    }

    public function test_only_admins_block_and_admins_cannot_be_blocked(): void
    {
        $this->block(as: $this->user)->assertForbidden();
        $this->actingAs($this->user)->getJson('/api/admin/users')->assertForbidden();
        $this->block($this->admin)->assertForbidden();
        $this->block(User::factory()->create(['role' => 'admin']))->assertForbidden();
        $this->assertSame(0, User::whereNotNull('blocked_at')->count());
    }

    public function test_reason_is_required_and_repeats_are_refused(): void
    {
        $this->block(body: [])->assertJsonValidationErrors('reason');
        $this->block(body: ['reason' => 'nakal'])->assertJsonValidationErrors('reason');
        $this->unblock()->assertConflict();

        $this->block()->assertOk();
        $this->block()->assertConflict();
    }

    /** Akun tidak bisa memblokir atau membuka blokirnya sendiri lewat form profil. */
    public function test_profile_update_cannot_change_the_block(): void
    {
        $this->actingAs($this->user)->putJson('/api/auth/profile', ['name' => 'Rangga', 'blocked_at' => now()->toISOString()]);

        $this->assertNull($this->user->fresh()->blocked_at);
    }

    public function test_admin_searches_and_filters_users(): void
    {
        $other = User::factory()->create(['name' => 'Dewi Lestari']);
        Item::factory()->create(['owner_id' => $this->user->id]);
        Rental::factory()->paid()->create(['owner_id' => $this->user->id]);
        Rental::factory()->create(['renter_id' => $this->user->id]);
        $this->actingAs($this->admin);

        foreach (['rangga', 'RANGGA@', '103000111'] as $keyword) {
            $this->getJson('/api/admin/users?q='.urlencode($keyword))
                ->assertJsonCount(1, 'data')
                ->assertJsonPath('data.0.id', $this->user->id)
                ->assertJsonPath('data.0.itemsCount', 1)
                ->assertJsonPath('data.0.ongoingRentals', 2);
        }
        $this->getJson('/api/admin/users?q=%25')->assertJsonCount(0, 'data');
        $this->assertNotContains($this->admin->id, array_column($this->getJson('/api/admin/users')->json('data'), 'id'));

        $this->block($other);
        $this->getJson('/api/admin/users?blocked=1')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $other->id);
    }

    public function test_item_rating_and_rental_count_follow_real_rentals(): void
    {
        $item = Item::factory()->create(['rating' => 4.9, 'completed_rentals' => 23]);
        foreach ([3, 4] as $stars) {
            $rental = Rental::factory()->create([
                'item_id' => $item->id, 'owner_id' => $item->owner_id,
                'status' => RentalStatus::MENUNGGU_KONFIRMASI_PENGEMBALIAN, 'paid_at' => now(),
            ]);
            app(\App\Services\RentalTransition::class)->apply($rental->id, [$rental->status], fn () => [
                'status' => RentalStatus::SELESAI, 'refund_amount' => 200_000, 'owner_compensation' => 100_000,
            ]);
            $this->actingAs($rental->renter)->postJson('/api/reviews', ['rental_id' => $rental->id, 'rating' => $stars, 'comment' => 'Oke'])->assertCreated();
            // Ulasan pemilik tentang penyewa bukan penilaian barang.
            $this->actingAs($rental->owner)->postJson('/api/reviews', ['rental_id' => $rental->id, 'rating' => 1, 'comment' => 'Telat'])->assertCreated();
        }

        $this->assertSame(4, Review::count());
        $this->assertSame([3.5, 25], [$item->fresh()->rating, $item->fresh()->completed_rentals]);
    }
}
