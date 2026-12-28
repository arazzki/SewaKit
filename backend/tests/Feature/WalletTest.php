<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Models\HandoverPhoto;
use App\Models\Notification;
use App\Models\Rental;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletCredit;
use App\Models\Withdrawal;
use App\Services\RentalCancellationService;
use App\Services\RentalTransition;
use App\Services\WalletService;
use Database\Seeders\HandoverSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use RuntimeException;
use Tests\TestCase;

/** Fitur 4: saldo pemilik dan penarikan dana. */
class WalletTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->owner = User::factory()->create();
        $this->admin = User::factory()->create(['role' => 'admin']);
    }

    /** Selesaikan satu sewa milik $owner dengan bagian pemilik sebesar $amount. */
    private function earn(int $amount): Rental
    {
        $rental = Rental::factory()->paid()->create(['owner_id' => $this->owner->id]);

        return app(RentalTransition::class)->apply($rental->id, [RentalStatus::SIAP_COD], fn (): array => [
            'status' => RentalStatus::SELESAI,
            'refund_amount' => 0,
            'owner_compensation' => $amount,
        ]);
    }

    private function withdraw(int $amount, array $overrides = []): TestResponse
    {
        return $this->actingAs($this->owner)->postJson('/api/owner/withdrawals', [
            'amount' => $amount,
            'bank_name' => 'BCA',
            'account_number' => '1234567890',
            'account_name' => 'Siti Aminah',
            ...$overrides,
        ]);
    }

    private function decide(Withdrawal $withdrawal, string $action, array $body = [], ?User $as = null): TestResponse
    {
        return $this->actingAs($as ?? $this->admin)->postJson("/api/admin/withdrawals/{$withdrawal->id}/{$action}", $body);
    }

    private function assertWallet(int $balance, int $pending, int $withdrawn, int $earned): void
    {
        $this->actingAs($this->owner)->getJson('/api/owner/wallet')->assertOk()->assertExactJson(['data' => [
            'balance' => $balance,
            'pendingWithdrawal' => $pending,
            'totalWithdrawn' => $withdrawn,
            'totalEarned' => $earned,
        ]]);
        $this->assertSame($earned, $balance + $pending + $withdrawn);
    }

    public function test_new_owner_has_empty_wallet(): void
    {
        $this->getJson('/api/owner/wallet')->assertUnauthorized();
        $this->assertWallet(0, 0, 0, 0);
    }

    public function test_owner_saves_bank_account_even_with_empty_wallet(): void
    {
        $url = '/api/owner/bank-account';
        $account = ['bank_name' => 'BCA', 'account_number' => '0123456789', 'account_name' => 'Siti Aminah'];

        $this->getJson($url)->assertUnauthorized();
        $this->putJson($url, $account)->assertUnauthorized();
        $this->actingAs($this->owner)->getJson($url)->assertOk()->assertExactJson(['data' => null]);

        $this->putJson($url, $account)->assertOk();
        $this->putJson($url, [...$account, 'bank_name' => 'BRI'])->assertOk();
        $this->getJson($url)->assertExactJson(['data' => [
            'bankName' => 'BRI', 'accountNumber' => '0123456789', 'accountName' => 'Siti Aminah',
        ]]);

        $this->actingAs($this->admin)->getJson($url)->assertExactJson(['data' => null]);
        $this->assertWallet(0, 0, 0, 0);
    }

    public function test_bank_account_must_be_valid(): void
    {
        $this->actingAs($this->owner)->putJson('/api/owner/bank-account', ['account_number' => '12-34'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['bank_name', 'account_number', 'account_name']);
    }

    public function test_changing_bank_account_keeps_earlier_withdrawals(): void
    {
        $this->earn(100_000);
        $this->withdraw(20_000)->assertCreated();

        $this->putJson('/api/owner/bank-account', [
            'bank_name' => 'BRI', 'account_number' => '99999', 'account_name' => 'Siti',
        ])->assertOk();

        $this->assertSame('1234567890', Withdrawal::firstOrFail()->account_number);
    }

    public function test_finished_rentals_fill_the_wallet(): void
    {
        $rental = $this->earn(100_000);
        $this->earn(50_000);

        $this->assertWallet(150_000, 0, 0, 150_000);
        $this->actingAs($this->owner)->getJson('/api/owner/wallet/credits')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.1.rentalId', $rental->id)
            ->assertJsonPath('data.1.itemName', $rental->item_name)
            ->assertJsonPath('data.1.amount', 100_000);
        $this->actingAs($this->admin)->getJson('/api/owner/wallet/credits')->assertJsonCount(0, 'data');
    }

    public function test_late_cancellation_pays_owner_but_free_cancellation_does_not(): void
    {
        $cancel = fn (Rental $rental) => app(RentalCancellationService::class)->cancel($rental->id, $rental->renter, null);

        $cancel(Rental::factory()->paid()->create(['owner_id' => $this->owner->id]));
        $this->assertSame(0, WalletCredit::count());

        $cancel(Rental::factory()->paid()->create(['owner_id' => $this->owner->id, 'cod_at' => now()->addHours(3)]));
        $this->assertWallet(50_000, 0, 0, 50_000);
    }

    public function test_one_rental_is_credited_once(): void
    {
        $rental = $this->earn(100_000);

        app(WalletService::class)->credit($rental);

        $this->assertWallet(100_000, 0, 0, 100_000);
    }

    public function test_failed_credit_cancels_the_status_change(): void
    {
        $rental = Rental::factory()->paid()->create(['owner_id' => $this->owner->id]);
        WalletCredit::creating(fn () => throw new RuntimeException('gagal'));

        try {
            app(RentalTransition::class)->apply($rental->id, [RentalStatus::SIAP_COD], fn (): array => [
                'status' => RentalStatus::SELESAI, 'owner_compensation' => 100_000,
            ]);
            $this->fail('Seharusnya gagal.');
        } catch (RuntimeException) {
        } finally {
            WalletCredit::flushEventListeners();
        }

        $this->assertSame(RentalStatus::SIAP_COD, $rental->fresh()->status);
        $this->assertWallet(0, 0, 0, 0);
    }

    public function test_withdrawal_holds_the_balance(): void
    {
        $this->earn(100_000);

        $this->withdraw(60_000)
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.amount', 60_000);

        $this->assertWallet(40_000, 60_000, 0, 100_000);
        $this->withdraw(40_001)->assertUnprocessable()->assertJsonPath('message', 'Saldo tidak mencukupi untuk penarikan dana.');
        $this->actingAs($this->owner)->getJson('/api/owner/withdrawals')->assertJsonCount(1, 'data');
        $this->actingAs($this->admin)->getJson('/api/owner/withdrawals')->assertJsonCount(0, 'data');
    }

    public function test_withdrawal_input_is_validated(): void
    {
        $this->earn(100_000);

        $this->withdraw(9_999)->assertJsonValidationErrors('amount');
        $this->withdraw(-50_000)->assertJsonValidationErrors('amount');
        $this->withdraw(20_000, ['account_number' => 'bukan-angka'])->assertJsonValidationErrors('account_number');
        $this->withdraw(20_000, ['account_name' => ''])->assertJsonValidationErrors('account_name');
        $this->assertSame(0, Withdrawal::count());
    }

    public function test_admin_approves_withdrawal_once(): void
    {
        $this->earn(100_000);
        $this->withdraw(60_000);
        $withdrawal = Withdrawal::sole();

        $this->decide($withdrawal, 'approve')->assertOk()->assertJsonPath('data.status', 'approved');

        $this->assertWallet(40_000, 0, 60_000, 100_000);
        $this->assertSame($this->owner->id, Notification::where('title', 'Penarikan Dana Berhasil')->sole()->user_id);
        $this->decide($withdrawal, 'approve')->assertConflict();
        $this->decide($withdrawal, 'reject', ['reason' => 'Berubah pikiran'])->assertConflict();
        $this->assertWallet(40_000, 0, 60_000, 100_000);
    }

    public function test_rejected_withdrawal_returns_the_balance(): void
    {
        $this->earn(100_000);
        $this->withdraw(60_000);
        $withdrawal = Withdrawal::sole();

        $this->decide($withdrawal, 'reject')->assertUnprocessable()->assertJsonValidationErrors('reason');
        $this->decide($withdrawal, 'reject', ['reason' => 'Nomor rekening salah.'])
            ->assertOk()
            ->assertJsonPath('data.status', 'rejected')
            ->assertJsonPath('data.rejectReason', 'Nomor rekening salah.');

        $this->assertWallet(100_000, 0, 0, 100_000);
        $this->assertStringContainsString('Nomor rekening salah.', Notification::where('title', 'Penarikan Dana Ditolak')->sole()->message);
    }

    public function test_only_another_admin_can_decide(): void
    {
        $this->earn(100_000);
        $this->withdraw(60_000);
        $withdrawal = Withdrawal::sole();

        $this->decide($withdrawal, 'approve', as: $this->owner)->assertForbidden();
        $this->actingAs($this->owner)->getJson('/api/admin/withdrawals')->assertForbidden();

        $this->owner->update(['role' => 'admin']);
        $this->decide($withdrawal, 'approve', as: $this->owner->fresh())->assertForbidden();
        $this->assertSame('pending', $withdrawal->fresh()->status);
    }

    public function test_admin_list_shows_pending_first(): void
    {
        $this->earn(100_000);
        $this->withdraw(10_000);
        $this->withdraw(20_000);
        $this->decide(Withdrawal::where('amount', 10_000)->sole(), 'approve');

        $this->actingAs($this->admin)->getJson('/api/admin/withdrawals')
            ->assertOk()
            ->assertJsonPath('data.0.amount', 20_000)
            ->assertJsonPath('data.0.ownerName', $this->owner->name)
            ->assertJsonPath('data.1.amount', 10_000);
    }

    public function test_migration_credits_rentals_finished_before_the_wallet_existed(): void
    {
        Rental::factory()->paid()->create(['owner_id' => $this->owner->id, 'status' => RentalStatus::SELESAI, 'owner_compensation' => 80_000]);
        Rental::factory()->paid()->create(['owner_id' => $this->owner->id, 'status' => RentalStatus::DIBATALKAN_MANUAL, 'owner_compensation' => 0]);
        $this->assertSame(0, Wallet::count());

        $migration = require database_path('migrations/2026_12_25_100002_credit_finished_rentals_to_wallets.php');
        $migration->up();
        $migration->up();

        $this->assertWallet(80_000, 0, 0, 80_000);
    }

    /** Jalankan ulang migrasi rekening seolah penarikan $withdrawals sudah ada sebelum kolomnya dibuat. */
    private function migrateBankAccount(array ...$withdrawals): Wallet
    {
        $wallet = Wallet::create(['owner_id' => $this->owner->id]);
        $migration = require database_path('migrations/2026_12_28_110000_add_bank_account_to_wallets_table.php');
        $migration->down();

        foreach ($withdrawals as $withdrawal) {
            Withdrawal::create([
                'wallet_id' => $wallet->id,
                'owner_id' => $this->owner->id,
                'amount' => 10_000,
                'bank_name' => 'BCA',
                'account_number' => '1234567890',
                'account_name' => 'Siti Aminah',
                'status' => Withdrawal::STATUS_APPROVED,
                ...$withdrawal,
            ]);
        }
        $migration->up();

        return $wallet->fresh();
    }

    public function test_bank_account_migration_copies_the_latest_withdrawal(): void
    {
        $wallet = $this->migrateBankAccount(
            ['account_number' => '11111'],
            [
                'bank_name' => str_repeat('b', 100),
                'account_number' => str_repeat('9', 30),
                'account_name' => str_repeat('é', 150),
                'status' => Withdrawal::STATUS_PENDING,
            ],
        );

        $this->assertSame(str_repeat('b', 100), $wallet->bank_name);
        $this->assertSame(str_repeat('9', 30), $wallet->account_number);
        $this->assertSame(str_repeat('é', 150), $wallet->account_name);
    }

    public function test_bank_account_migration_skips_rejected_and_broken_rows(): void
    {
        $wallet = $this->migrateBankAccount(
            [],
            ['account_number' => '99999', 'status' => Withdrawal::STATUS_REJECTED],
            ['account_number' => str_repeat('9', 31)],
            ['account_number' => str_repeat('9', 30)."\n"],
            ['account_number' => '1234'],
            ['account_number' => '1234-5678'],
            ['bank_name' => str_repeat('b', 101)],
            ['account_name' => str_repeat('n', 151)],
        );

        $this->assertSame('BCA', $wallet->bank_name);
        $this->assertSame('1234567890', $wallet->account_number);
        $this->assertSame('Siti Aminah', $wallet->account_name);
    }

    public function test_bank_account_migration_leaves_wallet_empty_without_usable_withdrawals(): void
    {
        $wallet = $this->migrateBankAccount(['status' => Withdrawal::STATUS_REJECTED]);

        $this->assertNull($wallet->account_number);
    }

    public function test_bank_account_migration_runs_on_empty_tables(): void
    {
        $this->assertNull($this->migrateBankAccount()->account_number);
    }

    public function test_demo_data_can_be_seeded_repeatedly(): void
    {
        Storage::fake(HandoverPhoto::DISK);
        $this->seed();
        $this->seed();

        $this->owner = User::where('email', HandoverSeeder::OWNER_EMAIL)->sole();
        $this->assertSame(2, $this->owner->items()->count());
        $this->assertWallet(70_000, 50_000, 0, 120_000);
    }
}
