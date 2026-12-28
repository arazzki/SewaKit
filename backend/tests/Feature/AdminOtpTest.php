<?php

namespace Tests\Feature;

use App\Mail\AccountMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;
use RuntimeException;
use Tests\TestCase;

/** Fitur 1: admin masuk dengan kode dari email. */
class AdminOtpTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->admin = User::factory()->create(['email' => 'admin@kampus.test', 'password' => 'password123', 'role' => 'admin']);
    }

    /** @param  array<string, string>  $extra */
    private function login(array $extra = []): TestResponse
    {
        return $this->postJson('/api/auth/login', ['login' => 'admin@kampus.test', 'password' => 'password123', ...$extra]);
    }

    private function sentCode(): string
    {
        return Mail::sent(AccountMail::class)->last()->code;
    }

    private function wrongCode(): string
    {
        return $this->sentCode() === '000000' ? '111111' : '000000';
    }

    public function test_password_alone_only_sends_a_code(): void
    {
        $this->login()->assertStatus(202)->assertJsonPath('otpRequired', true)->assertJsonMissingPath('token');

        $this->assertDatabaseCount('personal_access_tokens', 0);
        Mail::assertSent(AccountMail::class, fn (AccountMail $mail) => $mail->hasTo('admin@kampus.test') && preg_match('/^\d{6}$/', $mail->code) === 1);
    }

    public function test_right_code_logs_in_once(): void
    {
        $this->login();
        $code = $this->sentCode();

        $this->login(['otp' => $code])->assertOk()->assertJsonStructure(['token', 'user']);
        $this->login(['otp' => $code])->assertJsonValidationErrorFor('otp');
    }

    public function test_wrong_password_never_sends_a_code(): void
    {
        $this->login(['password' => 'salah'])->assertJsonValidationErrorFor('login');
        Mail::assertNothingSent();
    }

    public function test_code_expires_after_10_minutes(): void
    {
        $this->login();
        $this->travel(601)->seconds();

        $this->login(['otp' => $this->sentCode()])->assertJsonValidationErrorFor('otp');
    }

    public function test_only_the_newest_code_works(): void
    {
        $this->login();
        $old = $this->sentCode();
        $this->login();
        if ($old !== $this->sentCode()) {
            $this->login(['otp' => $old])->assertJsonValidationErrorFor('otp');
        }
        $this->login(['otp' => $this->sentCode()])->assertOk();
    }

    public function test_wrong_codes_lock_the_account_even_with_new_codes(): void
    {
        $this->login();
        for ($i = 0; $i < 5; $i++) {
            $this->travel(61)->seconds();
            $this->login(['otp' => $this->wrongCode()])->assertJsonValidationErrorFor('otp');
        }

        $this->travel(61)->seconds();
        $this->login(['otp' => $this->sentCode()])->assertTooManyRequests();
    }

    public function test_failed_email_is_reported(): void
    {
        Mail::shouldReceive('to')->andThrow(new RuntimeException('SMTP mati'));

        $this->login()->assertStatus(503);
    }

    public function test_students_do_not_need_a_code(): void
    {
        $this->admin->update(['role' => 'mahasiswa']);

        $this->login()->assertOk()->assertJsonStructure(['token']);
        Mail::assertNothingSent();
    }
}
