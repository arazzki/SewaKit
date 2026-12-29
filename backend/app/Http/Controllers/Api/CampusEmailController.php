<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\CampusVerificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/** Fitur 1: verifikasi email kampus, wajib sebelum mengajukan sewa. */
class CampusEmailController extends Controller
{
    public function __construct(private readonly CampusVerificationService $campus) {}

    /** Body: { campus_email } */
    public function store(Request $request): JsonResponse
    {
        if (is_string($request->input('campus_email'))) {
            $request->merge(['campus_email' => Str::lower(trim($request->input('campus_email')))]);
        }
        $validated = $request->validate(
            ['campus_email' => ['required', 'string', 'max:255', 'regex:'.CampusVerificationService::EMAIL_PATTERN]],
            [
                'campus_email.required' => 'Isi email kampus Anda.',
                'campus_email.regex' => 'Pakai email kampus yang berakhiran @student.telkomuniversity.ac.id, tanpa tanda +.',
            ],
        );
        $this->campus->send($request->user(), $validated['campus_email']);

        return response()->json(['message' => "Kode sudah dikirim ke {$validated['campus_email']}."]);
    }

    /** Body: { code } */
    public function verify(Request $request): JsonResponse
    {
        $validated = $request->validate(
            ['code' => ['required', 'string', 'max:20']],
            ['code.required' => 'Isi kode dari email kampus Anda.'],
        );

        return response()->json([
            'message' => 'Email kampus terverifikasi. Anda sudah bisa menyewa barang.',
            'user' => $this->campus->verify($request->user(), trim($validated['code'])),
        ]);
    }
}
