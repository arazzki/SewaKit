<?php

namespace Tests\Feature;

use App\Mail\AccountMail;
use App\Models\Item;
use App\Models\User;
use App\Services\AccountBlockService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Fitur 1: penyewa membuktikan dirinya mahasiswa lewat kode ke email kampus. */
class CampusVerificationTest extends TestCase
{
    use RefreshDatabase;

    private const EMAIL = 'budi@student.telkomuniversity.ac.id';

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        Mail::fake();
        $this->travelTo('2027-01-10 03:00:00');
        $this->user = User::factory()->withoutCampus()->create(['email' => 'budi@gmail.test']);
    }

    private function askCode(string $email = self::EMAIL, ?User $as = null): TestResponse
    {
        return $this->actingAs($as ?? $this->user)->postJson('/api/auth/campus-email', ['campus_email' => $email]);
    }

    private function verify(string $code, ?User $as = null): TestResponse
    {
        return $this->actingAs($as ?? $this->user)->postJson('/api/auth/campus-email/verify', ['code' => $code]);
    }

    private function sentCode(): string
    {
        return Mail::sent(AccountMail::class)->last()->code;
    }

    private function wrongCode(): string
    {
        return $this->sentCode() === '000000' ? '111111' : '000000';
    }

    private function book(User $as): TestResponse
    {
        return $this->actingAs($as)->postJson('/api/rentals', [
            'item' => Item::factory()->create()->slug,
            'start_date' => '2027-01-12',
            'end_date' => '2027-01-13',
            'cod_time' => '13:00',
            'cod_location' => 'Lobi TULT',
            'purpose_note' => 'Praktikum',
        ]);
    }

    public function test_right_code_verifies_the_account(): void
    {
        $this->askCode(' Budi@Student.TelkomUniversity.ac.id ')->assertOk();
        Mail::assertSent(AccountMail::class, fn (AccountMail $mail) => $mail->hasTo(self::EMAIL) && preg_match('/^\d{6}$/', $mail->code) === 1);
        $this->assertNull($this->user->fresh()->campus_email);

        $this->verify($this->sentCode())
            ->assertOk()
            ->assertJsonPath('user.campus_email', self::EMAIL)
            ->assertJsonPath('user.email', 'budi@gmail.test');

        $this->assertNotNull($this->user->fresh()->campus_verified_at);
        $this->askCode('lain@student.telkomuniversity.ac.id')->assertConflict();
    }

    public function test_only_plain_student_addresses_are_accepted(): void
    {
        $refused = [
            '', 'budi@gmail.com', 'budi@telkomuniversity.ac.id',
            'budi@student.telkomuniversity.ac.id.evil.com', 'budi@evil-student.telkomuniversity.ac.id',
            // Masuk ke kotak surat yang sama, jadi satu orang bisa memverifikasi banyak akun.
            'budi+2@student.telkomuniversity.ac.id',
        ];

        foreach ($refused as $i => $email) {
            $this->askCode($email, User::factory()->withoutCampus()->create())->assertJsonValidationErrors('campus_email');
        }
        Mail::assertNothingSent();
    }

    public function test_wrong_codes_lock_the_account_for_15_minutes(): void
    {
        $this->askCode();
        for ($i = 0; $i < 5; $i++) {
            $this->verify($this->wrongCode())->assertJsonValidationErrors('code');
        }

        $this->verify($this->sentCode())->assertTooManyRequests();
        $this->travel(2)->minutes();
        $this->askCode()->assertTooManyRequests();
        $this->assertNull($this->user->fresh()->campus_verified_at);

        $this->travel(14)->minutes();
        $this->askCode()->assertOk();
        $this->verify($this->sentCode())->assertOk();
    }

    public function test_code_expires_after_10_minutes_and_belongs_to_one_account(): void
    {
        $this->askCode();
        $this->verify($this->sentCode(), User::factory()->withoutCampus()->create())->assertJsonValidationErrors('code');

        $this->travel(11)->minutes();
        $this->verify($this->sentCode())->assertJsonValidationErrors('code');
    }

    /** Orang yang diblokir tidak bisa mulai lagi dengan akun baru dan email kampus yang sama. */
    public function test_one_campus_email_serves_one_account_even_when_blocked(): void
    {
        $this->askCode();
        $this->verify($this->sentCode())->assertOk();
        app(AccountBlockService::class)->block($this->user, User::factory()->create(['role' => 'admin']), 'Barang tidak kembali.');

        $this->askCode(as: User::factory()->withoutCampus()->create())
            ->assertJsonValidationErrors(['campus_email' => 'Email kampus ini sudah dipakai akun lain.']);
    }

    /** Dua akun meminta kode untuk email yang sama sebelum salah satunya selesai. */
    public function test_second_account_loses_the_race(): void
    {
        $other = User::factory()->withoutCampus()->create();
        $this->askCode();
        $first = $this->sentCode();
        $this->askCode(as: $other);

        $this->verify($this->sentCode(), $other)->assertOk();
        $this->verify($first)->assertJsonValidationErrors('campus_email');
        $this->assertNull($this->user->fresh()->campus_verified_at);
    }

    public function test_codes_are_not_sent_endlessly(): void
    {
        for ($i = 0; $i < 3; $i++) {
            $this->askCode()->assertOk();
        }

        $this->askCode()->assertTooManyRequests();
    }

    public function test_booking_needs_verification(): void
    {
        $this->book($this->user)->assertForbidden()->assertJsonPath('message', 'Verifikasi email kampus dulu sebelum mengajukan sewa.');
        $this->assertDatabaseCount('rentals', 0);

        $this->askCode();
        $this->verify($this->sentCode());
        $this->book($this->user->fresh())->assertCreated();
    }

    public function test_browsing_and_listing_items_need_no_verification(): void
    {
        $item = Item::factory()->create(['owner_id' => $this->user->id]);

        $this->getJson("/api/catalog/items/{$item->slug}")->assertOk();
        $this->actingAs($this->user)->patchJson("/api/owner/items/{$item->slug}", ['is_active' => false])->assertOk();
    }

    public function test_guests_cannot_ask_for_codes(): void
    {
        $this->postJson('/api/auth/campus-email', ['campus_email' => self::EMAIL])->assertUnauthorized();
        $this->postJson('/api/auth/campus-email/verify', ['code' => '123456'])->assertUnauthorized();
    }

    public function test_profile_form_cannot_mark_the_account_verified(): void
    {
        $this->actingAs($this->user)->putJson('/api/auth/profile', ['name' => 'Budi', 'campus_email' => self::EMAIL, 'campus_verified_at' => now()->toISOString()]);

        $this->assertNull($this->user->fresh()->campus_verified_at);
        $this->assertNull($this->user->fresh()->campus_email);
    }
}
