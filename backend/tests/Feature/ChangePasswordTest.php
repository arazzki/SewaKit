<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ChangePasswordTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private string $token;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create(['password' => 'sandi-lama']);
        $this->token = $this->user->createToken('auth_token')->plainTextToken;
    }

    /** @return array<string, string> */
    private function payload(array $overrides = []): array
    {
        return [
            'current_password' => 'sandi-lama',
            'password' => 'sandi-baru-1',
            'password_confirmation' => 'sandi-baru-1',
            ...$overrides,
        ];
    }

    public function test_guest_cannot_change_password(): void
    {
        $this->putJson('/api/auth/password', $this->payload())->assertUnauthorized();
    }

    public function test_user_changes_password_and_can_login_with_it(): void
    {
        $this->withToken($this->token)->putJson('/api/auth/password', $this->payload())->assertOk();

        $this->postJson('/api/auth/login', ['login' => $this->user->email, 'password' => 'sandi-baru-1'])->assertOk();
        $this->postJson('/api/auth/login', ['login' => $this->user->email, 'password' => 'sandi-lama'])->assertUnprocessable();
    }

    public function test_other_devices_are_logged_out_but_not_this_one(): void
    {
        $this->user->createToken('auth_token');

        $this->withToken($this->token)->putJson('/api/auth/password', $this->payload())->assertOk();

        $this->assertSame(1, $this->user->tokens()->count());
        $this->withToken($this->token)->getJson('/api/auth/me')->assertOk();
    }

    public function test_wrong_current_password_is_rejected(): void
    {
        $this->withToken($this->token)
            ->putJson('/api/auth/password', $this->payload(['current_password' => 'salah']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['current_password' => 'Kata sandi saat ini salah.']);

        $this->assertTrue(Hash::check('sandi-lama', $this->user->fresh()->password));
    }

    public function test_new_password_must_be_valid(): void
    {
        foreach ([
            ['password' => 'pendek', 'password_confirmation' => 'pendek'],
            ['password_confirmation' => 'tidak-cocok'],
            ['password' => 'sandi-lama', 'password_confirmation' => 'sandi-lama'],
        ] as $overrides) {
            $this->withToken($this->token)
                ->putJson('/api/auth/password', $this->payload($overrides))
                ->assertUnprocessable()
                ->assertJsonValidationErrors('password');
        }
    }
}
