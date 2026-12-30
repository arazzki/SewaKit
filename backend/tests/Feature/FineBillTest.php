<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Mail\NotificationMail;
use App\Models\FineBill;
use App\Models\Handover;
use App\Models\HandoverPhoto;
use App\Models\Item;
use App\Models\Payment;
use App\Models\Rental;
use App\Models\User;
use App\Models\WalletCredit;
use App\Services\HandoverService;
use App\Services\RentalBookingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Tagihan denda sewa tanpa deposit. 2 hari x Rp10.000, nilai barang Rp250.000. Xendit selalu ditiru. */
class FineBillTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private User $renter;

    private User $admin;

    /** @var array<string, array<string, mixed>> Tagihan menurut Xendit tiruan. */
    private array $invoices = [];

    private bool $isXenditDown = false;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake(HandoverPhoto::DISK);
        $this->travelTo('2027-01-10 03:00:00');
        config([
            'services.xendit.secret_key' => 'kunci-tes',
            'services.xendit.webhook_token' => 'token-tes',
            'services.xendit.base_url' => 'https://xendit.test',
        ]);
        Http::preventStrayRequests();
        Http::fake(fn (Request $request) => $this->xendit($request));

        $this->owner = User::factory()->create();
        $this->renter = User::factory()->create();
        $this->admin = User::factory()->create(['role' => 'admin']);
    }

    private function xendit(Request $request): mixed
    {
        if ($this->isXenditDown) {
            throw new ConnectionException('mati');
        }
        if (str_ends_with($request->url(), '/refunds')) {
            return Http::response(['id' => 'rfd-1', 'status' => 'SUCCEEDED']);
        }
        if ($request->method() === 'POST' && str_ends_with($request->url(), '/v2/invoices')) {
            $id = 'inv-'.(count($this->invoices) + 1);
            $this->invoices[$id] = [
                'id' => $id, 'external_id' => $request['external_id'], 'status' => 'PENDING',
                'amount' => $request['amount'], 'invoice_url' => "https://checkout.xendit.test/{$id}",
            ];

            return Http::response($this->invoices[$id]);
        }

        preg_match('#/invoices/(inv-\d+)#', $request->url(), $match);
        $id = $match[1];
        if (str_ends_with($request->url(), '/expire!')) {
            if ($this->invoices[$id]['status'] !== 'PENDING') {
                return Http::response(['error_code' => 'INVOICE_NOT_PENDING'], 400);
            }
            $this->invoices[$id]['status'] = 'EXPIRED';
        }

        return Http::response($this->invoices[$id]);
    }

    private function step(Rental $rental, User $as, string $path, array $body = []): TestResponse
    {
        $handover = Handover::where('rental_id', $rental->id)->sole();

        return $this->actingAs($as)->postJson("/api/handovers/{$handover->id}/{$path}", $body)->assertOk();
    }

    private function checklist(string $condition = 'BAIK'): array
    {
        return [
            'entries' => [['component_id' => 'unit', 'condition' => $condition, 'note' => 'Catatan']],
            'photos' => [UploadedFile::fake()->create('barang.jpg', 100, 'image/jpeg')],
        ];
    }

    /** Sewa yang barangnya kembali dalam $condition dan sudah dicatat pemilik. */
    private function returned(string $condition, int $deposit = 0): Rental
    {
        $this->travelTo('2027-01-10 03:00:00');
        $rental = Rental::factory()->approved()->create([
            'item_id' => Item::factory()->create(['owner_id' => $this->owner->id])->id,
            'owner_id' => $this->owner->id, 'renter_id' => $this->renter->id,
            'start_date' => '2027-01-12', 'end_date' => '2027-01-13', 'cod_at' => '2027-01-12 06:00:00',
            'rental_cost' => 20_000, 'deposit_amount' => $deposit, 'fine_limit' => $deposit ?: 250_000,
        ]);
        app(RentalBookingService::class)->markPaid($rental->id);
        $this->travelTo('2027-01-12 06:10:00');
        $this->step($rental, $this->renter, 'pickup/checklist', $this->checklist());
        $this->step($rental, $this->owner, 'pickup/confirm', ['code' => Handover::where('rental_id', $rental->id)->sole()->code]);
        $this->travelTo('2027-01-13 06:00:00');
        $this->step($rental, $this->owner, 'return/checklist', $this->checklist($condition));

        return $rental;
    }

    /** Barang rusak, penyewa setuju: tagihan Rp125.000. */
    private function bill(): FineBill
    {
        $rental = $this->returned('RUSAK');
        $this->step($rental, $this->renter, 'return/confirm');

        return FineBill::where('rental_id', $rental->id)->sole();
    }

    private function invoice(FineBill $bill, ?User $as = null): TestResponse
    {
        return $this->actingAs($as ?? $this->renter)->postJson("/api/fine-bills/{$bill->id}/invoice");
    }

    /** Xendit menerima uangnya, lalu mengirim kabar. */
    private function webhook(FineBill $bill, array $body = [], string $token = 'token-tes'): TestResponse
    {
        $bill = $bill->fresh();
        $this->invoices[$bill->xendit_invoice_id]['status'] = 'PAID';

        return $this->postJson('/api/payments/webhook/xendit', [
            ...$this->invoices[$bill->xendit_invoice_id], 'paid_amount' => $bill->amount, ...$body,
        ], ['x-callback-token' => $token]);
    }

    private function waive(FineBill $bill, ?User $as = null, string $reason = 'Sudah dibayar tunai ke pemilik.'): TestResponse
    {
        return $this->actingAs($as ?? $this->admin)->postJson("/api/admin/fine-bills/{$bill->id}/waive", ['reason' => $reason]);
    }

    private function balance(): int
    {
        return (int) $this->owner->wallet()->value('balance');
    }

    private function refundRequests(): int
    {
        return Http::recorded(fn (Request $r) => str_ends_with($r->url(), '/refunds'))->count();
    }

    // Kapan tagihan dibuat

    public function test_bill_opens_when_the_renter_agrees(): void
    {
        Mail::fake();
        $bill = $this->bill();

        $this->assertSame([125_000, FineBill::STATUS_UNPAID], [$bill->amount, $bill->status]);
        $this->assertSame(20_000, $this->balance());
        $this->assertDatabaseHas('notifications', ['user_id' => $this->renter->id, 'title' => 'Tagihan Denda']);
        Mail::assertSent(NotificationMail::class, fn (NotificationMail $mail) => $mail->hasTo($this->renter->email) && $mail->notification->title === 'Tagihan Denda');
    }

    public function test_bill_opens_when_the_deadline_passes(): void
    {
        $this->returned('HILANG');
        $this->travel(HandoverService::CONFIRM_HOURS)->hours();
        $this->artisan('rentals:settle-overdue')->assertSuccessful();

        $this->assertSame(250_000, FineBill::sole()->amount);
        $this->artisan('rentals:settle-overdue')->assertSuccessful();
        $this->assertDatabaseCount('fine_bills', 1);
    }

    public function test_bill_opens_with_the_amount_the_admin_decides(): void
    {
        $rental = $this->returned('HILANG');
        $this->step($rental, $this->renter, 'return/dispute', ['reason' => 'Harga aslinya lebih murah.']);
        $this->assertDatabaseCount('fine_bills', 0);

        $handover = Handover::where('rental_id', $rental->id)->sole();
        $this->actingAs($this->admin)->postJson("/api/admin/disputes/{$handover->id}/resolve", ['fine_amount' => 80_000, 'note' => 'Harga pasaran.'])
            ->assertOk()
            ->assertJsonPath('data.fineBill.amount', 80_000)
            ->assertJsonPath('data.fineBill.status', 'UNPAID');
    }

    public function test_no_bill_without_a_fine_or_with_a_deposit(): void
    {
        $this->step($this->returned('BAIK'), $this->renter, 'return/confirm');
        $secured = $this->returned('HILANG', deposit: 50_000);
        $this->step($secured, $this->renter, 'return/confirm');

        $this->assertDatabaseCount('fine_bills', 0);
        $this->assertSame([0, 70_000], [$secured->fresh()->refund_amount, $secured->fresh()->owner_compensation]);
    }

    // Pembayaran

    public function test_paid_bill_fills_the_owners_balance_exactly_once(): void
    {
        $bill = $this->bill();
        $this->invoice($bill)->assertOk()->assertJsonPath('data.invoiceUrl', 'https://checkout.xendit.test/inv-1');

        for ($i = 0; $i < 3; $i++) {
            $this->webhook($bill)->assertOk();
        }
        $this->artisan('payments:reconcile')->assertSuccessful();

        $this->assertSame(FineBill::STATUS_PAID, $bill->fresh()->status);
        $this->assertSame(145_000, $this->balance());
        $this->assertSame(
            [['type' => WalletCredit::TYPE_RENT, 'amount' => 20_000], ['type' => WalletCredit::TYPE_FINE, 'amount' => 125_000]],
            WalletCredit::where('rental_id', $bill->rental_id)->orderBy('id')->get(['type', 'amount'])->toArray(),
        );
        $this->assertDatabaseHas('notifications', ['user_id' => $this->owner->id, 'title' => 'Denda Dibayar']);
        $this->assertSame(1, $this->owner->hasMany(\App\Models\Notification::class)->where('title', 'Denda Dibayar')->count());
        $this->invoice($bill)->assertConflict();
        $this->actingAs($this->owner)->getJson('/api/owner/wallet/credits')
            ->assertJsonPath('data.0.type', 'FINE')->assertJsonPath('data.1.type', 'RENT');
    }

    /** Alasan utama tagihan denda dipisah dari tabel payments. */
    public function test_paid_fine_is_never_refunded(): void
    {
        $bill = $this->bill();
        // Sewanya sendiri dibayar lewat Xendit, seperti di kenyataan.
        Payment::create([
            'rental_id' => $bill->rental_id, 'external_id' => 'sewa-1', 'xendit_invoice_id' => 'inv-sewa',
            'rental_amount' => 20_000, 'deposit_amount' => 0, 'total_amount' => 20_000,
            'status' => Payment::STATUS_PAID, 'paid_at' => now(),
        ]);
        $this->invoice($bill);
        $this->webhook($bill)->assertOk();

        for ($i = 0; $i < 3; $i++) {
            $this->travel(1)->days();
            $this->artisan('payments:reconcile')->assertSuccessful();
            $this->artisan('rentals:settle-overdue')->assertSuccessful();
        }

        $this->assertSame(0, $this->refundRequests());
        $this->assertSame([FineBill::STATUS_PAID, 145_000], [$bill->fresh()->status, $this->balance()]);
        $this->assertSame(0, Payment::sole()->refunded_amount);
        $this->assertSame([RentalStatus::SELESAI, 0, 20_000], [$bill->rental->status, $bill->rental->refund_amount, $bill->rental->owner_compensation]);
    }

    public function test_payment_is_found_every_minute_without_a_webhook(): void
    {
        $bill = $this->bill();
        $this->invoice($bill);
        $this->artisan('payments:reconcile')->assertSuccessful();
        $this->assertSame(FineBill::STATUS_UNPAID, $bill->fresh()->status);

        $this->invoices['inv-1']['status'] = 'PAID';
        $this->artisan('payments:reconcile')->assertSuccessful();

        $this->assertSame([FineBill::STATUS_PAID, 145_000], [$bill->fresh()->status, $this->balance()]);
    }

    public function test_renter_sees_the_result_right_after_returning_from_xendit(): void
    {
        $bill = $this->bill();
        $this->invoice($bill);
        $this->invoices['inv-1']['status'] = 'PAID';

        $this->actingAs($this->renter)->postJson("/api/fine-bills/{$bill->id}/check")
            ->assertOk()->assertJsonPath('data.status', 'PAID')->assertJsonPath('data.invoiceUrl', null);
    }

    public function test_open_link_is_reused_and_an_expired_one_is_replaced(): void
    {
        $bill = $this->bill();
        $this->invoice($bill);
        $this->invoice($bill)->assertJsonPath('data.invoiceUrl', 'https://checkout.xendit.test/inv-1');
        $this->assertCount(1, $this->invoices);

        $this->invoices['inv-1']['status'] = 'EXPIRED';
        $this->artisan('payments:reconcile')->assertSuccessful();
        $this->assertSame([FineBill::STATUS_UNPAID, null], [$bill->fresh()->status, $bill->fresh()->xendit_invoice_id]);

        $this->invoice($bill)->assertOk()->assertJsonPath('data.invoiceUrl', 'https://checkout.xendit.test/inv-2');
        $this->assertNotSame($this->invoices['inv-1']['external_id'], $this->invoices['inv-2']['external_id']);
        $this->webhook($bill)->assertOk();
        $this->assertSame(145_000, $this->balance());
    }

    /** Penyewa membayar di tab lama, lalu menekan Bayar lagi sebelum kabarnya sampai. */
    public function test_clicking_pay_after_paying_does_not_open_a_second_invoice(): void
    {
        $bill = $this->bill();
        $this->invoice($bill);
        $this->invoices['inv-1']['status'] = 'PAID';

        $this->invoice($bill)->assertOk()->assertJsonPath('data.status', 'PAID');
        $this->assertCount(1, $this->invoices);
    }

    public function test_incomplete_payment_or_wrong_token_changes_nothing(): void
    {
        $bill = $this->bill();
        $this->invoice($bill);

        $this->webhook($bill, ['paid_amount' => 124_999])->assertOk();
        $this->webhook($bill, token: 'salah')->assertUnauthorized();

        $this->assertSame([FineBill::STATUS_UNPAID, 20_000], [$bill->fresh()->status, $this->balance()]);
    }

    public function test_only_the_renter_pays(): void
    {
        $bill = $this->bill();

        foreach ([$this->owner, $this->admin, User::factory()->create()] as $user) {
            $this->invoice($bill, $user)->assertNotFound();
            $this->actingAs($user)->postJson("/api/fine-bills/{$bill->id}/check")->assertNotFound();
        }
        $this->actingAs($this->owner)->getJson('/api/fine-bills')->assertJsonCount(0, 'data');
        $this->actingAs($this->renter)->getJson('/api/fine-bills')->assertJsonCount(1, 'data')->assertJsonPath('data.0.amount', 125_000);
    }

    // Larangan menyewa

    public function test_unpaid_bill_blocks_new_requests_and_approvals_until_paid(): void
    {
        $waiting = Rental::factory()->create(['renter_id' => $this->renter->id, 'cod_at' => '2027-02-01 06:00:00', 'hold_expires_at' => '2027-02-01 06:00:00']);
        $paid = Rental::factory()->paid()->create(['renter_id' => $this->renter->id]);
        $bill = $this->bill();
        $book = fn () => $this->actingAs($this->renter)->postJson('/api/rentals', [
            'item' => Item::factory()->create()->slug, 'start_date' => '2027-01-20', 'end_date' => '2027-01-20',
            'cod_time' => '13:00', 'cod_location' => 'Lobi TULT', 'purpose_note' => 'Praktikum',
        ]);
        $approve = fn () => $this->actingAs($waiting->owner)->postJson("/api/rentals/{$waiting->id}/approve");

        $book()->assertConflict()->assertJsonPath('message', 'Lunasi dulu tagihan denda Anda di halaman Deposit & Klaim.');
        $approve()->assertConflict()->assertJsonPath('message', 'Penyewa masih punya tagihan denda yang belum lunas.');
        $this->assertSame(RentalStatus::SIAP_COD, $paid->fresh()->status);

        $this->invoice($bill);
        $this->webhook($bill);

        $book()->assertCreated();
        $approve()->assertOk();
    }

    // Admin

    public function test_admin_sees_unpaid_bills_oldest_first_and_waives_one(): void
    {
        $first = $this->bill();
        $this->travel(1)->days();
        $second = $this->bill();
        FineBill::whereKey($second->id)->update(['created_at' => $first->created_at->addDay()]);

        $this->actingAs($this->admin)->getJson('/api/admin/fine-bills')
            ->assertJsonPath('data.0.id', $first->id)
            ->assertJsonPath('data.0.renterName', $this->renter->name)
            ->assertJsonPath('data.1.id', $second->id);
        $this->getJson('/api/admin/users?q='.urlencode($this->renter->email))->assertJsonPath('data.0.unpaidFines', 2);

        $this->waive($first, reason: 'tunai')->assertJsonValidationErrors('reason');
        $this->waive($first)->assertOk()->assertJsonPath('data.status', 'WAIVED');

        $fresh = $first->fresh();
        $this->assertSame([$this->admin->id, 'Sudah dibayar tunai ke pemilik.'], [$fresh->waived_by_id, $fresh->waive_reason]);
        // Hanya uang sewa dari dua sewa; tagihan yang dihapus tidak mengisi saldo.
        $this->assertSame(40_000, $this->balance());
        $this->getJson('/api/admin/fine-bills')->assertJsonPath('data.0.id', $second->id);
        $this->waive($first)->assertConflict();
        $this->invoice($first)->assertConflict();
        foreach ([$this->renter->id, $this->owner->id] as $id) {
            $this->assertDatabaseHas('notifications', ['user_id' => $id, 'title' => 'Tagihan Denda Dihapus']);
        }
    }

    public function test_waiving_closes_the_payment_link_first(): void
    {
        $bill = $this->bill();
        $this->invoice($bill);

        $this->isXenditDown = true;
        $this->waive($bill)->assertStatus(502);
        $this->assertSame(FineBill::STATUS_UNPAID, $bill->fresh()->status);

        $this->isXenditDown = false;
        $this->waive($bill)->assertOk();
        $this->assertSame('EXPIRED', $this->invoices['inv-1']['status']);
    }

    public function test_waiving_is_refused_when_the_money_already_arrived(): void
    {
        $bill = $this->bill();
        $this->invoice($bill);
        $this->invoices['inv-1']['status'] = 'PAID';

        $this->waive($bill)->assertConflict()->assertJsonPath('message', 'Tagihan ini ternyata sudah dibayar, jadi tidak bisa dihapus.');
        $this->assertSame([FineBill::STATUS_PAID, 145_000], [$bill->fresh()->status, $this->balance()]);
    }

    public function test_link_that_already_expired_does_not_stop_the_admin(): void
    {
        $bill = $this->bill();
        $this->invoice($bill);
        $this->invoices['inv-1']['status'] = 'EXPIRED';

        $this->waive($bill)->assertOk();
    }

    public function test_only_an_uninvolved_admin_may_waive(): void
    {
        $bill = $this->bill();

        $this->waive($bill, $this->renter)->assertForbidden();
        foreach ([$this->renter, $this->owner] as $party) {
            $party->update(['role' => 'admin']);
            $this->waive($bill, $party)->assertForbidden();
        }
        $this->assertSame(FineBill::STATUS_UNPAID, $bill->fresh()->status);
    }
}
