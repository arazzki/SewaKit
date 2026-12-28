<?php

namespace Tests\Feature;

use App\Mail\AccountMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Fitur 1: lupa kata sandi. */
class ForgotPasswordTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        config(['app.frontend_url' => 'https://web.test']);
        $this->user = User::factory()->create(['email' => 'Budi@Kampus.test', 'password' => 'password-lama']);
    }

    private function forgot(string $email = 'budi@kampus.test'): TestResponse
    {
        return $this->postJson('/api/auth/forgot-password', ['email' => $email]);
    }

    /** @return array{email: string, token: string} */
    private function link(): array
    {
        $url = Mail::sent(AccountMail::class)->last()->url;
        $this->assertStringStartsWith('https://web.test/reset-password?', $url);
        parse_str((string) parse_url($url, PHP_URL_QUERY), $query);

        return $query;
    }

    /** @param  array<string, string>  $body */
    private function reset(array $body): TestResponse
    {
        return $this->postJson('/api/auth/reset-password', [
            'password' => 'password-baru', 'password_confirmation' => 'password-baru', ...$body,
        ]);
    }

    public function test_link_changes_the_password_and_logs_out_every_device(): void
    {
        $this->user->createToken('auth_token');
        $this->forgot()->assertOk();
        $link = $this->link();

        $this->reset($link)->assertOk();

        $this->assertTrue(Hash::check('password-baru', $this->user->fresh()->password));
        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->reset([...$link, 'password' => 'password-lain', 'password_confirmation' => 'password-lain'])
            ->assertJsonValidationErrorFor('token');
    }

    public function test_unknown_email_gets_the_same_answer(): void
    {
        $known = $this->forgot()->assertOk()->json();
        $unknown = $this->forgot('tidakada@kampus.test')->assertOk()->json();

        $this->assertSame($known, $unknown);
        Mail::assertSentCount(1);
    }

    public function test_link_expires_after_an_hour(): void
    {
        $this->forgot();
        $this->travel(61)->minutes();

        $this->reset($this->link())->assertJsonValidationErrorFor('token');
        $this->assertTrue(Hash::check('password-lama', $this->user->fresh()->password));
    }

    public function test_link_only_works_for_its_own_account(): void
    {
        $other = User::factory()->create(['password' => 'password-lama']);
        $this->forgot();

        $this->reset([...$this->link(), 'email' => $other->email])->assertJsonValidationErrorFor('token');
        $this->assertTrue(Hash::check('password-lama', $other->fresh()->password));
    }

    public function test_input_is_validated(): void
    {
        $this->forgot('bukan-email')->assertJsonValidationErrorFor('email');
        $this->forgot();
        $this->reset([...$this->link(), 'password' => 'pendek', 'password_confirmation' => 'pendek'])->assertJsonValidationErrorFor('password');
        $this->reset([...$this->link(), 'password_confirmation' => 'beda'])->assertJsonValidationErrorFor('password');
    }

    public function test_requests_are_limited(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->forgot("orang{$i}@kampus.test")->assertOk();
        }
        $this->forgot()->assertTooManyRequests();
    }
}
