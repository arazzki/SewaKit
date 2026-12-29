<?php

namespace Tests\Unit;

use App\Services\DepositPolicy;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class DepositPolicyTest extends TestCase
{
    /** @return array<string, array{int, int}> */
    public static function maximums(): array
    {
        return [
            'murah, 50%' => [250_000, 125_000],
            'tepat di batas murah' => [300_000, 150_000],
            'sedikit di atas batas, 20%' => [300_001, 60_000],
            'mahal, 20%' => [8_000_000, 1_600_000],
            'dibulatkan ke bawah ke ribuan' => [99_999, 49_000],
            'nilai terkecil' => [1_000, 0],
        ];
    }

    #[DataProvider('maximums')]
    public function test_maximum_deposit(int $itemValue, int $expected): void
    {
        $this->assertSame($expected, (new DepositPolicy)->maxDeposit($itemValue));
    }

    /** @return array<string, array{int, int|null, int}> */
    public static function fineLimits(): array
    {
        return [
            'dengan deposit' => [50_000, 250_000, 50_000],
            'dengan deposit, barang lama' => [200_000, null, 200_000],
            'tanpa deposit' => [0, 250_000, 250_000],
            'tanpa deposit, barang lama' => [0, null, 0],
        ];
    }

    #[DataProvider('fineLimits')]
    public function test_fine_limit(int $deposit, ?int $itemValue, int $expected): void
    {
        $this->assertSame($expected, (new DepositPolicy)->fineLimit($deposit, $itemValue));
    }
}
