<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;
use Throwable;

/** Permintaan ke Xendit gagal. Rinciannya masuk log, bukan ke pengguna. */
class PaymentGatewayException extends RuntimeException
{
    /** @param  bool  $isRefused  Xendit menolak; mengulang permintaan yang sama tidak ada gunanya. */
    public function __construct(string $message, public readonly bool $isRefused = false, ?Throwable $previous = null)
    {
        parent::__construct($message, previous: $previous);
    }

    public function render(): JsonResponse
    {
        return response()->json(['message' => 'Layanan pembayaran sedang bermasalah. Coba lagi.'], 502);
    }
}
