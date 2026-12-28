<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class LoginTest extends TestCase
{
    use RefreshDatabase;

    private const THROTTLED = 'Terlalu banyak percobaan. Coba lagi dalam satu menit.';

    public function test_login_mengabaikan_huruf_besar_di_email(): void
    {
        $this->user('ani@kampus.test');

        $this->login('Ani@Kampus.test')->assertOk()->assertJsonPath('user.email', 'ani@kampus.test');
    }

    public function test_akun_lama_dengan_email_huruf_besar_tetap_bisa_masuk(): void
    {
        $this->user('Budi@Kampus.test');

        $this->login('budi@kampus.test')->assertOk();
    }

    public function test_dua_akun_lama_beda_huruf_besar_masuk_ke_akun_masing_masing(): void
    {
        $first = $this->user('Budi@Kampus.test');
        $second = $this->user('budi@kampus.test');

        $this->login('Budi@Kampus.test')->assertOk()->assertJsonPath('user.id', $first->id);
        $this->login('budi@kampus.test')->assertOk()->assertJsonPath('user.id', $second->id);
    }

    public function test_daftar_menerima_email_biasa_dan_menyimpannya_dengan_huruf_kecil(): void
    {
        $this->register('Citra@Gmail.com')->assertCreated()->assertJsonPath('user.email', 'citra@gmail.com');
    }

    public function test_email_sama_beda_huruf_besar_tidak_bisa_didaftarkan_lagi(): void
    {
        $this->user('ani@kampus.test');
        $this->user('Budi@Kampus.test');

        $this->register('ANI@kampus.test')->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->register('budi@kampus.test')->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    public function test_login_dibatasi_setelah_lima_kali_salah(): void
    {
        $this->user('ani@kampus.test');

        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->login('ani@kampus.test', 'salah')->assertUnprocessable();
        }

        // Beda huruf besar tidak boleh jadi jalan untuk mendapat jatah baru.
        $this->login('ANI@kampus.test')->assertTooManyRequests()->assertJsonPath('message', self::THROTTLED);
    }

    public function test_batas_login_tidak_mengenai_akun_lain(): void
    {
        $this->user('ani@kampus.test');
        $this->user('budi@kampus.test');

        for ($attempt = 1; $attempt <= 6; $attempt++) {
            $this->login('ani@kampus.test', 'salah');
        }

        $this->login('budi@kampus.test')->assertOk();
    }

    public function test_login_yang_isinya_bukan_teks_ditolak_dengan_rapi(): void
    {
        $this->postJson('/api/auth/login', ['login' => ['a'], 'password' => 'x'])->assertUnprocessable();
        $this->postJson('/api/auth/register', ['email' => ['a']])->assertUnprocessable();
    }

    public function test_daftar_dibatasi_sepuluh_kali_per_menit(): void
    {
        for ($attempt = 1; $attempt <= 10; $attempt++) {
            $this->postJson('/api/auth/register', [])->assertUnprocessable();
        }

        $this->postJson('/api/auth/register', [])->assertTooManyRequests()->assertJsonPath('message', self::THROTTLED);
    }

    private function user(string $email): User
    {
        return User::factory()->create(['email' => $email, 'password' => 'password123']);
    }

    private function login(string $login, string $password = 'password123'): TestResponse
    {
        return $this->postJson('/api/auth/login', compact('login', 'password'));
    }

    private function register(string $email): TestResponse
    {
        return $this->postJson('/api/auth/register', [
            'name' => 'Pengguna Baru',
            'email' => $email,
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);
    }
}
