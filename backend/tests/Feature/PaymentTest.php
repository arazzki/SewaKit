<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Models\Handover;
use App\Models\Notification;
use App\Models\Payment;
use App\Models\Rental;
use App\Models\User;
use App\Services\RentalCancellationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Sleep;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Fitur 9: pembayaran lewat Xendit dan pengembalian dana. Xendit selalu ditiru di sini. */
class PaymentTest extends TestCase
{
    use RefreshDatabase;

    private Rental $rental;

    /** Status tagihan menurut Xendit tiruan. */
    private string $invoiceStatus = 'PENDING';

    private int $refundHttpStatus = 200;

    private bool $isXenditDown = false;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2027-01-04 03:00:00');
        config([
            'services.xendit.secret_key' => 'kunci-tes',
            'services.xendit.webhook_token' => 'token-tes',
            'services.xendit.base_url' => 'https://xendit.test',
        ]);
        Http::preventStrayRequests();
        Http::fake(function (Request $request) {
            if ($this->isXenditDown) {
                throw new ConnectionException('mati');
            }
            if (str_ends_with($request->url(), '/refunds')) {
                return Http::response(['id' => 'rfd-1', 'status' => 'PENDING', 'error_code' => 'X'], $this->refundHttpStatus);
            }
            if (str_ends_with($request->url(), '/expire!')) {
                $this->invoiceStatus = 'EXPIRED';
            }

            return Http::response([
                'id' => 'inv-1',
                'status' => $this->invoiceStatus,
                'amount' => 300_000,
                'invoice_url' => 'https://checkout.xendit.test/inv-1',
            ]);
        });

        $this->rental = Rental::factory()->approved()->create();
    }

    private function invoice(?User $as = null): TestResponse
    {
        return $this->actingAs($as ?? $this->rental->renter)
            ->postJson("/api/payments/rentals/{$this->rental->id}/invoice");
    }

    private function check(?User $as = null): TestResponse
    {
        return $this->actingAs($as ?? $this->rental->renter)
            ->postJson("/api/payments/rentals/{$this->rental->id}/check");
    }

    private function webhook(array $body = [], ?string $token = 'token-tes'): TestResponse
    {
        return $this->postJson('/api/payments/webhook/xendit', [
            'id' => 'inv-1',
            'external_id' => Payment::first()?->external_id,
            'status' => 'PAID',
            'amount' => 300_000,
            'paid_amount' => 300_000,
            ...$body,
        ], $token === null ? [] : ['x-callback-token' => $token]);
    }

    private function pay(): Payment
    {
        $this->invoice()->assertSuccessful();
        $this->webhook()->assertOk();

        return Payment::firstOrFail();
    }

    private function reconcile(): void
    {
        $this->artisan('payments:reconcile')->assertSuccessful();
    }

    /** @return list<Request> */
    private function refundRequests(): array
    {
        return Http::recorded(fn (Request $r) => str_ends_with($r->url(), '/refunds'))->map(fn ($pair) => $pair[0])->values()->all();
    }

    // Tagihan

    public function test_renter_gets_invoice_with_amount_from_rental(): void
    {
        $this->rental->update(['payment_expires_at' => now()->addMinutes(30)]);

        $this->actingAs($this->rental->renter)
            ->postJson("/api/payments/rentals/{$this->rental->id}/invoice", ['rental_amount' => 1, 'deposit_amount' => 0])
            ->assertCreated()
            ->assertJsonPath('data.status', 'PENDING')
            ->assertJsonPath('data.totalAmount', 300_000)
            ->assertJsonPath('data.invoiceUrl', 'https://checkout.xendit.test/inv-1')
            ->assertJsonMissingPath('data.xenditPayload');

        Http::assertSent(fn (Request $r) => $r->url() === 'https://xendit.test/v2/invoices'
            && $r['amount'] === 300_000
            && $r['invoice_duration'] === 1800
            && $r['payer_email'] === $this->rental->renter->email
            && $r['success_redirect_url'] === "http://localhost:3000/payments?rental={$this->rental->id}");
    }

    public function test_invoice_only_offers_methods_that_can_be_refunded(): void
    {
        $this->invoice()->assertCreated();

        Http::assertSent(fn (Request $r) => $r->url() === 'https://xendit.test/v2/invoices'
            && $r['payment_methods'] === ['CREDIT_CARD', 'DANA', 'SHOPEEPAY', 'GOPAY']);
    }

    /** @param  list<string>  $methods */
    #[DataProvider('refundWindows')]
    public function test_invoice_skips_methods_whose_refund_window_ends_too_early(int $daysUntilEnd, array $methods): void
    {
        $this->rental->update(['end_date' => now()->addDays($daysUntilEnd)->toDateString()]);

        $this->invoice()->assertCreated();

        $sent = Http::recorded(fn (Request $r) => str_ends_with($r->url(), '/v2/invoices'))->sole()[0];
        $this->assertSame($methods, $sent['payment_methods']);
    }

    /** @return array<string, array{int, list<string>}> */
    public static function refundWindows(): array
    {
        return [
            'tepat batas DANA' => [16, ['CREDIT_CARD', 'DANA', 'SHOPEEPAY', 'GOPAY']],
            'lewat batas DANA' => [17, ['CREDIT_CARD', 'SHOPEEPAY', 'GOPAY']],
            '20 hari lagi' => [20, ['CREDIT_CARD', 'SHOPEEPAY', 'GOPAY']],
            'tepat batas GoPay' => [31, ['CREDIT_CARD', 'SHOPEEPAY', 'GOPAY']],
            '40 hari lagi' => [40, ['CREDIT_CARD', 'SHOPEEPAY']],
            'lebih dari setahun' => [400, ['CREDIT_CARD', 'SHOPEEPAY']],
        ];
    }

    public function test_only_the_renter_can_pay(): void
    {
        $this->postJson("/api/payments/rentals/{$this->rental->id}/invoice")->assertUnauthorized();
        $this->postJson("/api/payments/rentals/{$this->rental->id}/check")->assertUnauthorized();
        $this->invoice($this->rental->owner)->assertForbidden();
        $this->invoice(User::factory()->create())->assertNotFound();
        $this->check(User::factory()->create())->assertNotFound();

        $this->assertSame(0, Payment::count());
        Http::assertNothingSent();
    }

    public function test_public_refund_endpoint_is_gone(): void
    {
        $payment = $this->pay();

        $this->actingAs(User::factory()->create())
            ->postJson("/api/payments/{$payment->id}/refund", ['amount' => 1000, 'reason' => 'iseng'])
            ->assertNotFound();
    }

    public function test_open_invoice_is_reused(): void
    {
        $this->invoice()->assertCreated();
        $this->invoice()->assertOk()->assertJsonPath('data.invoiceUrl', 'https://checkout.xendit.test/inv-1');

        $this->assertSame(1, Payment::count());
    }

    public function test_invoice_is_refused_when_rental_is_not_payable(): void
    {
        foreach ([
            Rental::factory()->create(),
            Rental::factory()->paid()->create(),
            Rental::factory()->approved()->create(['payment_expires_at' => now()]),
        ] as $rental) {
            $this->rental = $rental;
            $this->invoice()->assertConflict();
        }

        Http::assertNothingSent();
    }

    public function test_xendit_failure_is_reported_without_details_and_can_be_retried(): void
    {
        $this->isXenditDown = true;
        $this->invoice()->assertStatus(502)->assertJsonPath('message', 'Layanan pembayaran sedang bermasalah. Coba lagi.');

        $this->isXenditDown = false;
        $this->invoice()->assertCreated();
    }

    // Pelunasan

    public function test_webhook_marks_rental_paid_once(): void
    {
        $this->pay();
        $this->webhook()->assertOk();
        $this->webhook(['status' => 'SETTLED'])->assertOk();

        $this->assertSame(RentalStatus::SIAP_COD, $this->rental->fresh()->status);
        $this->assertSame('PAID', Payment::sole()->status);
        $this->assertSame(1, Handover::count());
        $this->assertEqualsCanonicalizing(
            [$this->rental->renter_id, $this->rental->owner_id],
            Notification::where('title', 'Pembayaran Diterima')->pluck('user_id')->all(),
        );
        $this->reconcile();
        $this->assertSame([], $this->refundRequests());
    }

    public function test_webhook_rejects_wrong_token(): void
    {
        $this->invoice();

        $this->webhook(token: 'salah')->assertUnauthorized();
        $this->webhook(token: null)->assertUnauthorized();
        config(['services.xendit.webhook_token' => null]);
        $this->webhook(token: '')->assertUnauthorized();

        $this->assertSame(RentalStatus::DISETUJUI_MENUNGGU_BAYAR, $this->rental->fresh()->status);
    }

    public function test_webhook_ignores_underpaid_and_unknown_invoices(): void
    {
        $this->invoice();

        $this->webhook(['paid_amount' => 1000])->assertOk();
        $this->webhook(['external_id' => 'tidak-ada'])->assertNotFound();
        $this->webhook(['external_id' => null])->assertNotFound();

        $this->assertSame('PENDING', Payment::sole()->status);
        $this->assertSame(RentalStatus::DISETUJUI_MENUNGGU_BAYAR, $this->rental->fresh()->status);
    }

    public function test_late_expired_webhook_does_not_undo_payment(): void
    {
        $this->pay();
        $this->webhook(['status' => 'EXPIRED'])->assertOk();

        $this->assertSame('PAID', Payment::sole()->status);
    }

    public function test_check_asks_xendit_when_webhook_has_not_arrived(): void
    {
        $this->check()->assertOk()->assertJsonPath('data', null);
        $this->invoice();
        $this->check()->assertOk()->assertJsonPath('data.status', 'PENDING');

        $this->invoiceStatus = 'PAID';
        $this->check()->assertOk()->assertJsonPath('data.status', 'PAID');

        $this->assertSame(RentalStatus::SIAP_COD, $this->rental->fresh()->status);
    }

    public function test_busy_item_is_settled_on_the_next_attempt(): void
    {
        Sleep::fake(syncWithCarbon: true);
        $this->invoice();
        $lock = Cache::lock("rental-item:{$this->rental->item_id}", 60);
        $lock->get();
        $this->webhook()->assertStatus(503);
        $lock->release();

        $this->reconcile();

        $this->assertSame(RentalStatus::SIAP_COD, $this->rental->fresh()->status);
        $this->assertSame([], $this->refundRequests());
    }

    public function test_reconcile_finds_payment_without_webhook(): void
    {
        $this->invoice();
        $this->invoiceStatus = 'PAID';

        $this->reconcile();

        $this->assertSame(RentalStatus::SIAP_COD, $this->rental->fresh()->status);
    }

    // Pengembalian dana

    public function test_payment_after_cancellation_is_refunded_in_full_once(): void
    {
        $this->invoice();
        app(RentalCancellationService::class)->cancel($this->rental->id, $this->rental->renter, null);
        $this->webhook()->assertOk();

        $this->reconcile();
        $this->reconcile();

        $this->assertCount(1, $this->refundRequests());
        $request = $this->refundRequests()[0];
        $this->assertSame(['inv-1', 300_000, 'CANCELLATION'], [$request['invoice_id'], $request['amount'], $request['reason']]);
        $this->assertTrue($request->hasHeader('idempotency-key'));
        $this->assertSame(['REFUNDED', 300_000], [Payment::sole()->status, Payment::sole()->refunded_amount]);
        $this->assertSame(RentalStatus::DIBATALKAN_MANUAL, $this->rental->fresh()->status);
    }

    public function test_late_cancellation_refunds_amount_from_policy(): void
    {
        $this->pay();
        $this->travelTo($this->rental->cod_at->subHours(2));
        app(RentalCancellationService::class)->cancel($this->rental->id, $this->rental->renter, null);

        $this->reconcile();
        $this->reconcile();

        $this->assertCount(1, $this->refundRequests());
        $this->assertSame(250_000, $this->refundRequests()[0]['amount']);
        $this->assertSame(['PAID', 250_000], [Payment::sole()->status, Payment::sole()->refunded_amount]);
    }

    public function test_refund_is_retried_with_same_key_when_xendit_is_down(): void
    {
        $this->pay();
        app(RentalCancellationService::class)->cancel($this->rental->id, $this->rental->owner, null);

        $this->refundHttpStatus = 500;
        $this->reconcile();
        $this->assertSame(0, Payment::sole()->refunded_amount);
        $this->refundHttpStatus = 200;
        $this->reconcile();

        [$first, $second] = $this->refundRequests();
        $this->assertSame($first->header('idempotency-key'), $second->header('idempotency-key'));
        $this->assertSame(300_000, Payment::sole()->refunded_amount);
    }

    public function test_refused_refund_stops_and_waits_for_admin(): void
    {
        $this->pay();
        app(RentalCancellationService::class)->cancel($this->rental->id, $this->rental->owner, null);

        $this->refundHttpStatus = 400;
        $this->reconcile();
        $this->reconcile();

        $this->assertCount(1, $this->refundRequests());
        $this->assertSame(0, Payment::sole()->refunded_amount);
        $this->check()->assertJsonPath('data.refundStatus', 'FAILED');
    }

    public function test_failed_refund_webhook_is_recorded(): void
    {
        $payment = $this->pay();
        app(RentalCancellationService::class)->cancel($this->rental->id, $this->rental->owner, null);
        $this->reconcile();
        $this->check()->assertJsonPath('data.refundStatus', 'SENT');

        $this->postJson('/api/payments/webhook/xendit', [
            'event' => 'refund.failed',
            'data' => ['reference_id' => $payment->external_id, 'failure_code' => 'REFUND_FAILED'],
        ], ['x-callback-token' => 'token-tes'])->assertOk();

        $this->check()->assertJsonPath('data.refundStatus', 'FAILED')->assertJsonPath('data.refundedAmount', 0);
    }

    public function test_open_invoice_is_closed_when_rental_is_cancelled(): void
    {
        $this->invoice();
        app(RentalCancellationService::class)->cancel($this->rental->id, $this->rental->renter, null);

        $this->reconcile();

        $this->assertSame('EXPIRED', Payment::sole()->status);
        Http::assertSent(fn (Request $r) => $r->url() === 'https://xendit.test/invoices/inv-1/expire!');
    }
}
