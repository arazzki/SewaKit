<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AdminOtpService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        if (is_string($request->input('email'))) {
            $request->merge(['email' => Str::lower(trim($request->input('email')))]);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'nim' => 'nullable|string|max:30|unique:users,nim',
            'email' => ['bail', 'required', 'string', 'email', 'max:255', $this->emailIsFree(...)],
            'phone' => 'nullable|string|max:25',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'nim' => $validated['nim'] ?? null,
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'password' => $validated['password'], 
            'role' => 'mahasiswa',
        ]);

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Registrasi berhasil',
            'user' => $user,
            'token' => $token,
        ], 201);
    }

    /** Akun lama bisa tersimpan dengan huruf besar, jadi dibandingkan tanpa beda huruf besar. */
    private function emailIsFree(string $attribute, string $value, Closure $fail): void
    {
        if (User::whereRaw('LOWER(email) = ?', [$value])->exists()) {
            $fail('Email ini sudah terdaftar.');
        }
    }

    /** Admin butuh dua langkah: tanpa `otp`, kodenya dikirim ke email dan belum ada token. */
    public function login(Request $request, AdminOtpService $otp)
    {
        $validated = $request->validate([
            'login' => 'required|string',
            'otp' => 'nullable|string|max:20',
            'password' => 'required|string',
        ]);

        $user = User::findByLogin($validated['login']);

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'login' => ['Email/NIM atau password salah.'],
            ]);
        }

        // Setelah kata sandi dicek, supaya orang lain tidak bisa tahu akun mana yang diblokir.
        if ($user->isBlocked()) {
            throw ValidationException::withMessages([
                'login' => ["Akun ini diblokir admin. Alasan: {$user->blocked_reason}"],
            ]);
        }

        if ($user->role === 'admin') {
            if (($validated['otp'] ?? null) === null) {
                $otp->send($user);

                return response()->json(['otpRequired' => true, 'message' => 'Kode masuk sudah dikirim ke email.'], 202);
            }
            $otp->verify($user, trim($validated['otp']));
        }

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Login berhasil',
            'user' => $user,
            'token' => $token,
        ]);
    }

    public function me(Request $request)
    {
        return response()->json([
            'user' => $request->user(),
        ]);
    }

    public function updateProfile(Request $request)
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'nim' => 'sometimes|nullable|string|max:30|unique:users,nim,' . $user->id,
            'phone' => 'sometimes|nullable|string|max:25',
        ]);

        $user->update($validated);

        return response()->json([
            'message' => 'Profil berhasil diperbarui',
            'user' => $user->fresh(),
        ]);
    }

    public function updatePassword(Request $request)
    {
        $user = $request->user();

        $validated = $request->validate([
            'current_password' => 'required|string',
            'password' => 'required|string|min:8|confirmed|different:current_password',
        ], [
            'current_password.required' => 'Isi kata sandi saat ini.',
            'password.required' => 'Isi kata sandi baru.',
            'password.min' => 'Kata sandi baru minimal 8 karakter.',
            'password.confirmed' => 'Konfirmasi kata sandi baru tidak cocok.',
            'password.different' => 'Kata sandi baru harus berbeda dari yang lama.',
        ]);

        if (! Hash::check($validated['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['Kata sandi saat ini salah.'],
            ]);
        }

        $user->update(['password' => $validated['password']]);

        // Perangkat lain harus masuk ulang dengan kata sandi baru.
        $user->tokens()->whereKeyNot($user->currentAccessToken()->getKey())->delete();

        return response()->json([
            'message' => 'Kata sandi berhasil diperbarui',
        ]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Logout berhasil',
        ]);
    }
}