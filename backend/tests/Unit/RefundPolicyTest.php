<?php

namespace Tests\Unit;

use App\Models\Rental;
use App\Services\RefundPolicy;
use Carbon\CarbonImmutable;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class RefundPolicyTest extends TestCase
{
    private const COD_AT = '2027-01-10 06:00:00';

    private function rental(bool $paid = true): Rental
    {
        return new Rental([
            'rental_cost' => 150_001,
            'deposit_amount' => 200_000,
            'cod_at' => CarbonImmutable::parse(self::COD_AT),
            'paid_at' => $paid ? CarbonImmutable::parse('2027-01-05') : null,
        ]);
    }

    public static function cancellations(): array
    {
        return [
            'belum bayar, penyewa' => [false, 'RENTER', 60, 0, 0],
            'belum bayar, pemilik' => [false, 'OWNER', 60, 0, 0],
            'penyewa 25 jam sebelum COD' => [true, 'RENTER', 25 * 60, 350_001, 0],
            'penyewa tepat 12 jam' => [true, 'RENTER', 12 * 60, 350_001, 0],
            'penyewa 11 jam 59 menit' => [true, 'RENTER', 12 * 60 - 1, 275_000, 75_001],
            'pemilik 1 jam sebelum COD' => [true, 'OWNER', 60, 350_001, 0],
        ];
    }

    #[DataProvider('cancellations')]
    public function test_cancellation(bool $paid, string $by, int $minutesBefore, int $refund, int $compensation): void
    {
        $at = CarbonImmutable::parse(self::COD_AT)->subMinutes($minutesBefore);

        $settlement = (new RefundPolicy)->forCancellation($this->rental($paid), $by, $at);

        $this->assertSame([$refund, $compensation], [$settlement->refundAmount, $settlement->ownerCompensation]);
    }

    public function test_no_show(): void
    {
        $renterAbsent = (new RefundPolicy)->forNoShow($this->rental(), 'RENTER');
        $ownerAbsent = (new RefundPolicy)->forNoShow($this->rental(), 'OWNER');

        $this->assertSame([200_000, 150_001], [$renterAbsent->refundAmount, $renterAbsent->ownerCompensation]);
        $this->assertSame([350_001, 0], [$ownerAbsent->refundAmount, $ownerAbsent->ownerCompensation]);
    }
}
