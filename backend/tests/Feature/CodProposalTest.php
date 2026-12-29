<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Models\Handover;
use App\Models\HandoverChecklist;
use App\Models\Item;
use App\Models\Notification;
use App\Models\Rental;
use App\Models\User;
use App\Services\RentalBookingService;
use App\Services\RentalCancellationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/** Usulan titik COD: sebelum disetujui (dari pemilik) dan setelah lunas (dari kedua pihak). */
class CodProposalTest extends TestCase
{
    use RefreshDatabase;

    private const PLACE = 'Kantin Asrama Putri';

    /** 15.00 WIB di tanggal mulai sewa. */
    private const NEW_TIME = '2027-01-12T08:00:00+00:00';

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2027-01-10 03:00:00');
    }

    /** COD awal: Lobi Gedung TULT, 12 Januari 13.00 WIB. */
    private function rental(array $attributes = []): Rental
    {
        return Rental::factory()->create([
            'item_id' => Item::factory()->create()->id,
            'start_date' => '2027-01-12',
            'end_date' => '2027-01-13',
            'cod_at' => '2027-01-12 06:00:00',
            ...$attributes,
        ]);
    }

    private function paidRental(): Rental
    {
        $rental = $this->rental(['status' => RentalStatus::DISETUJUI_MENUNGGU_BAYAR, 'payment_expires_at' => now()->addHours(2)]);

        return app(RentalBookingService::class)->markPaid($rental->id);
    }

    private function propose(Rental $rental, User $as, array $body = []): TestResponse
    {
        return $this->actingAs($as)->postJson("/api/rentals/{$rental->id}/cod-proposal", [
            'cod_location' => self::PLACE,
            'cod_time' => '15:00',
            ...$body,
        ]);
    }

    private function answer(Rental $rental, User $as, string $answer, array $body = []): TestResponse
    {
        return $this->actingAs($as)->postJson("/api/rentals/{$rental->id}/cod-proposal/{$answer}", [
            'cod_location' => self::PLACE,
            'cod_at' => self::NEW_TIME,
            ...$body,
        ]);
    }

    private function assertCodUnchanged(Rental $rental): void
    {
        $this->assertSame('Lobi Gedung TULT', $rental->fresh()->cod_location);
        $this->assertSame('2027-01-12T06:00:00+00:00', $rental->fresh()->cod_at->toIso8601String());
    }

    private function assertNoProposal(Rental $rental): void
    {
        $fresh = $rental->fresh();
        $this->assertSame(
            [null, null, null, null],
            [$fresh->cod_proposed_by, $fresh->cod_proposed_location, $fresh->cod_proposed_at, $fresh->cod_proposal_note],
        );
    }

    public function test_owner_proposes_before_approval_and_old_place_stays(): void
    {
        $rental = $this->rental();

        $this->propose($rental, $rental->owner, ['note' => 'Saya ada kelas sampai jam 3.'])
            ->assertOk()
            ->assertJsonPath('data.status', 'MENUNGGU_PERSETUJUAN')
            ->assertJsonPath('data.codLocation', 'Lobi Gedung TULT')
            ->assertJsonPath('data.codProposal', [
                'by' => 'OWNER',
                'location' => self::PLACE,
                'codAt' => self::NEW_TIME,
                'note' => 'Saya ada kelas sampai jam 3.',
            ]);

        $this->assertCodUnchanged($rental);
        $notice = Notification::where('user_id', $rental->renter_id)->sole();
        $this->assertSame($rental->id, $notice->rental_id);
        $this->assertStringContainsString(self::PLACE, $notice->message);
        $this->assertStringContainsString('15:00 WIB', $notice->message);
    }

    public function test_renter_accepting_approves_the_request_at_the_new_place(): void
    {
        $rental = $this->rental();
        $this->propose($rental, $rental->owner);

        $this->answer($rental, $rental->renter, 'accept')
            ->assertOk()
            ->assertJsonPath('data.status', 'DISETUJUI_MENUNGGU_BAYAR')
            ->assertJsonPath('data.codLocation', self::PLACE)
            ->assertJsonPath('data.codAt', self::NEW_TIME)
            ->assertJsonPath('data.paymentExpiresAt', '2027-01-10T05:00:00+00:00')
            ->assertJsonPath('data.codProposal', null);

        $this->assertNoProposal($rental);
        $this->assertTrue(Notification::where('user_id', $rental->owner_id)->exists());
    }

    public function test_payment_deadline_follows_the_new_time(): void
    {
        $rental = $this->rental(['start_date' => '2027-01-10', 'cod_at' => '2027-01-10 08:00:00']);
        // 11.00 WIB, sejam dari sekarang.
        $this->propose($rental, $rental->owner, ['cod_time' => '11:00'])->assertOk();

        $this->answer($rental, $rental->renter, 'accept', ['cod_at' => '2027-01-10T04:00:00+00:00'])
            ->assertJsonPath('data.paymentExpiresAt', '2027-01-10T04:00:00+00:00');
    }

    public function test_only_the_owner_proposes_before_approval(): void
    {
        $rental = $this->rental();

        $this->propose($rental, $rental->renter)->assertForbidden();
        $this->propose($rental, User::factory()->create())->assertNotFound();
        $this->assertNoProposal($rental);
    }

    public function test_proposer_and_strangers_cannot_answer(): void
    {
        $rental = $this->paidRental();
        $this->propose($rental, $rental->renter)->assertOk();

        foreach (['accept', 'decline'] as $answer) {
            $this->answer($rental, $rental->renter, $answer)->assertForbidden();
            $this->answer($rental, User::factory()->create(), $answer)->assertNotFound();
        }
        $this->assertCodUnchanged($rental);
    }

    public function test_owner_can_still_approve_the_original_place(): void
    {
        $rental = $this->rental();
        $this->propose($rental, $rental->owner);

        $this->actingAs($rental->owner)->postJson("/api/rentals/{$rental->id}/approve")
            ->assertOk()
            ->assertJsonPath('data.codProposal', null);

        $this->assertCodUnchanged($rental);
        $this->assertNoProposal($rental);
        $this->answer($rental, $rental->renter, 'accept')->assertConflict();
    }

    public function test_answering_a_replaced_proposal_is_refused(): void
    {
        $rental = $this->rental();
        $this->propose($rental, $rental->owner);
        $this->propose($rental, $rental->owner, ['cod_time' => '17:00'])->assertOk();

        $this->answer($rental, $rental->renter, 'accept')
            ->assertConflict()
            ->assertJsonPath('message', 'Usulan titik COD sudah berubah. Muat ulang halaman.');

        $this->assertCodUnchanged($rental);
        $this->assertSame(RentalStatus::MENUNGGU_PERSETUJUAN, $rental->fresh()->status);
    }

    public function test_invalid_places_and_times_are_refused(): void
    {
        $rental = $this->rental();

        $this->propose($rental, $rental->owner, ['cod_location' => 'GKU'])->assertJsonValidationErrors('cod_location');
        $this->propose($rental, $rental->owner, ['cod_location' => '        '])->assertJsonValidationErrors('cod_location');
        $this->propose($rental, $rental->owner, ['cod_location' => str_repeat('a', 151)])->assertJsonValidationErrors('cod_location');
        $this->propose($rental, $rental->owner, ['cod_time' => '25:00'])->assertJsonValidationErrors('cod_time');
        $this->propose($rental, $rental->owner, ['note' => str_repeat('a', 301)])->assertJsonValidationErrors('note');
        $this->propose($rental, $rental->owner, ['cod_location' => 'Lobi Gedung TULT', 'cod_time' => '13:00'])
            ->assertConflict()
            ->assertJsonPath('message', 'Titik dan jam COD ini sama dengan yang sekarang.');

        $this->assertNoProposal($rental);
    }

    public function test_past_times_are_refused_when_proposing_and_when_accepting(): void
    {
        $rental = $this->rental(['start_date' => '2027-01-10', 'cod_at' => '2027-01-10 08:00:00']);

        $this->propose($rental, $rental->owner, ['cod_time' => '09:00'])->assertConflict();

        $this->propose($rental, $rental->owner, ['cod_time' => '11:00'])->assertOk();
        $this->travelTo('2027-01-10 04:01:00');
        $this->answer($rental, $rental->renter, 'accept', ['cod_at' => '2027-01-10T04:00:00+00:00'])->assertConflict();
        $this->assertSame(RentalStatus::MENUNGGU_PERSETUJUAN, $rental->fresh()->status);
    }

    public function test_hold_limit_still_applies_and_names_the_unanswered_proposal(): void
    {
        $rental = $this->rental(['hold_expires_at' => now()->addHour()]);
        $this->propose($rental, $rental->owner);
        $this->travel(61)->minutes();

        $this->answer($rental, $rental->renter, 'accept')->assertConflict();
        $this->propose($rental, $rental->owner, ['cod_time' => '16:00'])->assertConflict();

        app(RentalCancellationService::class)->cancelExpired();
        $this->assertSame(RentalStatus::BATAL_OTOMATIS_SISTEM, $rental->fresh()->status);
        $this->assertSame('Usulan titik COD tidak dijawab dalam 24 jam.', $rental->fresh()->cancel_reason);
        $this->assertNoProposal($rental);
    }

    public function test_either_party_changes_the_place_after_payment(): void
    {
        foreach ([['renter', 'owner'], ['owner', 'renter']] as [$proposer, $other]) {
            $rental = $this->paidRental();

            $this->propose($rental, $rental->{$proposer})->assertOk()->assertJsonPath('data.canChangeCod', true);
            $this->assertCodUnchanged($rental);

            $this->answer($rental, $rental->{$other}, 'accept')
                ->assertOk()
                ->assertJsonPath('data.status', 'SIAP_COD')
                ->assertJsonPath('data.codLocation', self::PLACE);

            $handover = Handover::where('rental_id', $rental->id)->sole();
            $this->assertSame([self::PLACE, '15:00 WIB'], [$handover->cod_location, $handover->cod_time]);
            $this->assertNoProposal($rental);
        }
    }

    public function test_declining_after_payment_keeps_the_old_place(): void
    {
        $rental = $this->paidRental();
        $this->propose($rental, $rental->owner);
        Notification::query()->delete();

        $this->answer($rental, $rental->renter, 'decline')
            ->assertOk()
            ->assertJsonPath('data.status', 'SIAP_COD')
            ->assertJsonPath('data.codProposal', null);

        $this->assertCodUnchanged($rental);
        $this->assertSame($rental->owner_id, Notification::sole()->user_id);
    }

    /** Sebelum disetujui, menolak usulan berarti membatalkan pengajuan. */
    public function test_request_proposals_cannot_be_declined(): void
    {
        $rental = $this->rental();
        $this->propose($rental, $rental->owner);

        $this->answer($rental, $rental->renter, 'decline')->assertConflict();
        $this->assertSame(self::PLACE, $rental->fresh()->cod_proposed_location);
    }

    /** Kalau tidak, pihak yang tidak datang bisa menggeser jam untuk menghindari laporan. */
    public function test_paid_rental_is_locked_once_cod_time_passes(): void
    {
        $rental = $this->paidRental();
        $this->propose($rental, $rental->renter)->assertOk();
        $this->travelTo('2027-01-12 06:00:00');

        $this->answer($rental, $rental->owner, 'accept')->assertConflict();
        $this->propose($rental, $rental->renter, ['cod_time' => '17:00'])->assertConflict();
        $this->actingAs($rental->renter)->getJson("/api/rentals/{$rental->id}")->assertJsonPath('data.canChangeCod', false);
        $this->assertCodUnchanged($rental);
    }

    public function test_paid_rental_is_locked_once_pickup_checklist_is_filled(): void
    {
        $rental = $this->paidRental();
        $this->propose($rental, $rental->renter)->assertOk();
        $handover = Handover::where('rental_id', $rental->id)->sole();
        $handover->checklists()->create([
            'stage' => HandoverChecklist::STAGE_PICKUP,
            'filled_by_id' => $rental->renter_id,
            'entries' => [],
        ]);

        $this->answer($rental, $rental->owner, 'accept')->assertConflict();
        $this->propose($rental, $rental->owner, ['cod_time' => '17:00'])->assertConflict();
        $this->assertCodUnchanged($rental);
    }

    public function test_no_proposals_while_waiting_for_payment_or_after_the_rental_ends(): void
    {
        foreach ([RentalStatus::DISETUJUI_MENUNGGU_BAYAR, RentalStatus::DISEWA, RentalStatus::DIBATALKAN_MANUAL] as $status) {
            $rental = $this->rental(['status' => $status]);
            $this->propose($rental, $rental->owner)->assertConflict();
        }
    }

    public function test_custom_place_is_accepted_when_booking(): void
    {
        $item = Item::factory()->create(['units_available' => 1]);
        $body = [
            'item' => $item->slug, 'start_date' => '2027-01-12', 'end_date' => '2027-01-13',
            'cod_time' => '13:00', 'purpose_note' => 'Praktikum',
        ];

        $this->actingAs(User::factory()->create())
            ->postJson('/api/rentals', [...$body, 'cod_location' => 'GKU'])->assertJsonValidationErrors('cod_location');
        $this->postJson('/api/rentals', [...$body, 'cod_location' => '  '.self::PLACE.' '])
            ->assertCreated()
            ->assertJsonPath('data.codLocation', self::PLACE);
    }
}
