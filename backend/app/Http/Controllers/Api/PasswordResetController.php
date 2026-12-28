<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\AccountMail;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;
use Throwable;

/** Fitur 1: lupa kata sandi. */
class PasswordResetController extends Controller
{
    /** Jawabannya selalu sama, supaya orang lain tidak bisa mengecek email mana yang terdaftar. */
    public function sendLink(Request $request): JsonResponse
    {
        $validated = $request->validate(
            ['email' => ['required', 'string', 'email', 'max:255']],
            ['email.required' => 'Isi email Anda.', 'email.email' => 'Format email tidak valid.'],
        );
        $user = User::findByLogin($validated['email']);

        if ($user !== null) {
            try {
                Password::sendResetLink(['email' => $user->email], $this->mailLink(...));
            } catch (Throwable $e) {
                report($e);
            }
        }

        return response()->json(['message' => 'Kalau email itu terdaftar, tautan ganti kata sandi sudah dikirim.']);
    }

    public function reset(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ], [
            'password.required' => 'Isi kata sandi baru.',
            'password.min' => 'Kata sandi baru minimal 8 karakter.',
            'password.confirmed' => 'Konfirmasi kata sandi baru tidak cocok.',
        ]);

        $status = Password::reset($validated, function (User $user, string $password): void {
            $user->update(['password' => $password]);
            // Siapa pun yang sudah masuk harus masuk ulang dengan kata sandi baru.
            $user->tokens()->delete();
        });

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages([
                'token' => ['Tautan sudah tidak berlaku. Minta tautan baru.'],
            ]);
        }

        return response()->json(['message' => 'Kata sandi berhasil diganti. Silakan masuk.']);
    }

    private function mailLink(User $user, string $token): void
    {
        $query = http_build_query(['email' => $user->email, 'token' => $token]);

        Mail::to($user)->send(new AccountMail(
            $user,
            'Ganti Kata Sandi',
            'Tekan tombol di bawah untuk membuat kata sandi baru. Tautan berlaku '.config('auth.passwords.users.expire').' menit.',
            url: rtrim((string) config('app.frontend_url'), '/')."/reset-password?{$query}",
        ));
    }
}
