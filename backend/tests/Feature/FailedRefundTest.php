<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Models\Payment;
use App\Models\Rental;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Fitur 9: refund yang ditolak Xendit ditangani Admin. */
class FailedRefundTest extends TestCase
{
    use RefreshDatabase;

    private Payment $payment;

    private User $admin;

    private int $refundHttpStatus = 400;

    private int $refundNumber = 0;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.xendit.secret_key' => 'kunci-tes',
            'services.xendit.base_url' => 'https://xendit.test',
            'services.xendit.webhook_token' => 'token-tes',
        ]);
        Http::preventStrayRequests();
        Http::fake(['xendit.test/refunds' => function () {
            $this->refundNumber++;

            return Http::response(['id' => "rfd-{$this->refundNumber}", 'status' => 'PENDING', 'error_code' => 'X'], $this->refundHttpStatus);
        }]);

        $this->admin = User::factory()->create(['role' => 'admin']);
        $rental = Rental::factory()->paid()->create([
            'status' => RentalStatus::DIBATALKAN_MANUAL,
            'refund_amount' => 300_000,
            'owner_compensation' => 0,
        ]);
        $this->payment = Payment::create([
            'rental_id' => $rental->id, 'external_id' => 'sewakit-tes', 'xendit_invoice_id' => 'inv-1',
            'rental_amount' => 100_000, 'deposit_amount' => 200_000, 'total_amount' => 300_000,
            'status' => Payment::STATUS_PAID,
        ]);
        $this->artisan('payments:reconcile')->assertSuccessful();
    }

    private function act(string $action, array $body = [], ?User $as = null): TestResponse
    {
        return $this->actingAs($as ?? $this->admin)->postJson("/api/admin/refunds/{$this->payment->id}/{$action}", $body);
    }

    /** @return list<string> */
    private function keys(): array
    {
        return Http::recorded()->map(fn ($pair) => $pair[0]->header('idempotency-key')[0])->all();
    }

    private function failWebhook(string $refundId): void
    {
        $this->postJson('/api/payments/webhook/xendit', [
            'event' => 'refund.failed',
            'data' => ['id' => $refundId, 'reference_id' => 'sewakit-tes', 'failure_code' => 'INSUFFICIENT_BALANCE'],
        ], ['x-callback-token' => 'token-tes'])->assertOk();
    }

    public function test_admin_sees_failed_refunds(): void
    {
        $this->actingAs($this->admin)->getJson('/api/admin/refunds')
            ->assertOk()
            ->assertJsonPath('data.0.id', $this->payment->id)
            ->assertJsonPath('data.0.amount', 300_000)
            ->assertJsonPath('data.0.renterEmail', $this->payment->rental->renter->email);
        $this->actingAs($this->payment->rental->renter)->getJson('/api/admin/refunds')->assertForbidden();
    }

    public function test_retry_sends_a_new_request(): void
    {
        $this->refundHttpStatus = 200;
        $this->act('retry')->assertOk();

        $this->assertSame(['REFUNDED', 300_000, null], [$this->payment->refresh()->status, $this->payment->refunded_amount, $this->payment->refund_error]);
        $this->assertCount(2, array_unique($this->keys()));
        $this->act('retry')->assertConflict();
        $this->actingAs($this->admin)->getJson('/api/admin/refunds')->assertJsonCount(0, 'data');
    }

    public function test_refused_retry_stays_in_the_queue(): void
    {
        $this->act('retry')->assertConflict();
        $this->artisan('payments:reconcile')->assertSuccessful();

        $this->assertCount(2, $this->keys());
        $this->actingAs($this->admin)->getJson('/api/admin/refunds')->assertJsonCount(1, 'data');
    }

    public function test_unreachable_xendit_is_continued_by_the_scheduler(): void
    {
        $this->refundHttpStatus = 500;
        $this->act('retry')->assertStatus(502);
        $this->refundHttpStatus = 200;
        $this->artisan('payments:reconcile')->assertSuccessful();

        [, $second, $third] = $this->keys();
        $this->assertSame($second, $third);
        $this->assertSame(300_000, $this->payment->refresh()->refunded_amount);
    }

    public function test_admin_records_a_manual_transfer(): void
    {
        $this->act('manual')->assertJsonValidationErrorFor('note');
        $this->act('manual', ['note' => 'Transfer BCA 28 Des.'])->assertOk();
        $this->act('manual', ['note' => 'Dua kali.'])->assertConflict();
        $this->artisan('payments:reconcile')->assertSuccessful();
        $this->failWebhook('rfd-1');

        $this->assertCount(1, $this->keys());
        $this->actingAs($this->payment->rental->renter)
            ->postJson("/api/payments/rentals/{$this->payment->rental_id}/check")
            ->assertJsonPath('data.refundStatus', 'MANUAL')
            ->assertJsonPath('data.refundedAmount', 300_000);
    }

    public function test_repeated_webhook_of_an_old_refund_is_ignored(): void
    {
        $this->refundHttpStatus = 200;
        $this->act('retry')->assertOk();

        $this->failWebhook('rfd-1');
        $this->assertSame(300_000, $this->payment->refresh()->refunded_amount);
        $this->failWebhook('rfd-2');
        $this->assertSame(0, $this->payment->refresh()->refunded_amount);
    }

    public function test_only_neutral_admin_can_act(): void
    {
        $renter = $this->payment->rental->renter;
        $this->act('manual', ['note' => 'x'], $renter)->assertForbidden();
        $renter->update(['role' => 'admin']);
        $this->act('manual', ['note' => 'x'], $renter->fresh())->assertForbidden();
        $this->act('retry', as: $renter->fresh())->assertForbidden();
    }
}
