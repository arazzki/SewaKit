<?php

namespace App\Services;

use App\Enums\RentalStatus;
use App\Exceptions\RentalConflictException;
use App\Models\Rental;
use App\Models\User;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Support\Facades\DB;

/**
 * Usulan titik dan jam COD. Janji lama berlaku sampai usulannya disetujui.
 *
 * MENUNGGU_PERSETUJUAN ── pemilik mengusulkan ── penyewa setuju ──▶ DISETUJUI_MENUNGGU_BAYAR
 * SIAP_COD ── salah satu pihak mengusulkan ── pihak lain setuju atau menolak ──▶ tetap SIAP_COD
 */
class CodProposalService
{
    public function __construct(
        private readonly RentalBookingService $bookings,
        private readonly HandoverService $handovers,
        private readonly NotificationService $notifications,
    ) {}

    /** $actor harus penyewa atau pemilik sewa ini. Menggantikan usulan yang belum dijawab. */
    public function propose(int $rentalId, User $actor, string $location, CarbonImmutable $codAt, ?string $note): Rental
    {
        $rental = $this->locked($rentalId, function (Rental $rental) use ($actor, $location, $codAt, $note): array {
            if ($rental->status === RentalStatus::MENUNGGU_PERSETUJUAN) {
                abort_if($rental->partyOf($actor) !== Rental::OWNER, 403, 'Titik COD pengajuan ini hanya bisa diusulkan pemilik.');
                if ($rental->hold_expires_at <= now()) {
                    throw new RentalConflictException('Batas 24 jam untuk menanggapi pengajuan sudah lewat.');
                }
            } else {
                $this->ensureChangeable($rental);
            }
            $this->ensureUpcoming($codAt);
            if ($location === $rental->cod_location && $codAt->equalTo($rental->cod_at)) {
                throw new RentalConflictException('Titik dan jam COD ini sama dengan yang sekarang.');
            }

            return [
                'cod_proposed_by' => $rental->partyOf($actor),
                'cod_proposed_location' => $location,
                'cod_proposed_at' => $codAt->utc(),
                'cod_proposal_note' => $note,
            ];
        });
        $this->notifications->codProposed($this->otherParty($rental, $actor), $actor->name, $rental);

        return $rental;
    }

    /** $seenLocation dan $seenAt adalah usulan yang dibaca penjawab, supaya ia tidak menyetujui usulan lain. */
    public function accept(int $rentalId, User $actor, string $seenLocation, CarbonImmutable $seenAt): Rental
    {
        $agree = function (Rental $rental) use ($actor, $seenLocation, $seenAt): array {
            $this->ensureAnswerable($rental, $actor, $seenLocation, $seenAt);
            $this->ensureUpcoming($rental->cod_proposed_at);

            return ['cod_location' => $rental->cod_proposed_location, 'cod_at' => $rental->cod_proposed_at];
        };

        if (Rental::findOrFail($rentalId)->status === RentalStatus::MENUNGGU_PERSETUJUAN) {
            $rental = $this->bookings->approve($rentalId, $agree);
        } else {
            $rental = $this->locked($rentalId, function (Rental $rental) use ($agree): array {
                $this->ensureChangeable($rental);
                $changes = $agree($rental);
                $this->handovers->reschedule($rental->id, $changes['cod_location'], $changes['cod_at']);

                return [...$changes, ...Rental::NO_COD_PROPOSAL];
            });
        }
        $this->notifications->codProposalAccepted($this->otherParty($rental, $actor), $actor->name, $rental);

        return $rental;
    }

    public function decline(int $rentalId, User $actor, string $seenLocation, CarbonImmutable $seenAt): Rental
    {
        $rental = $this->locked($rentalId, function (Rental $rental) use ($actor, $seenLocation, $seenAt): array {
            if ($rental->status === RentalStatus::MENUNGGU_PERSETUJUAN) {
                throw new RentalConflictException('Kalau titik COD-nya tidak cocok, batalkan pengajuannya.');
            }
            $this->ensureAnswerable($rental, $actor, $seenLocation, $seenAt);

            return Rental::NO_COD_PROPOSAL;
        });
        $this->notifications->codProposalDeclined($this->otherParty($rental, $actor), $actor->name, $rental);

        return $rental;
    }

    /**
     * Tidak lewat RentalTransition: statusnya tetap, jadi notifikasi perubahan status tidak boleh terkirim lagi.
     *
     * @param  Closure(Rental): array<string, mixed>  $changes
     */
    private function locked(int $rentalId, Closure $changes): Rental
    {
        return DB::transaction(function () use ($rentalId, $changes): Rental {
            $rental = Rental::lockForUpdate()->findOrFail($rentalId);
            $rental->update($changes($rental));

            return $rental;
        });
    }

    private function ensureChangeable(Rental $rental): void
    {
        if (! $rental->canChangeCod()) {
            throw new RentalConflictException('Titik COD sewa ini tidak bisa diubah lagi.');
        }
    }

    private function ensureUpcoming(CarbonImmutable $codAt): void
    {
        if ($codAt <= now()) {
            throw new RentalConflictException('Jam COD yang diusulkan sudah lewat.');
        }
    }

    private function ensureAnswerable(Rental $rental, User $actor, string $seenLocation, CarbonImmutable $seenAt): void
    {
        if ($rental->cod_proposed_by === null
            || $rental->cod_proposed_location !== $seenLocation
            || ! $rental->cod_proposed_at->equalTo($seenAt)) {
            throw new RentalConflictException('Usulan titik COD sudah berubah. Muat ulang halaman.');
        }
        abort_if($rental->cod_proposed_by === $rental->partyOf($actor), 403, 'Usulan Anda harus dijawab pihak lain.');
    }

    private function otherParty(Rental $rental, User $actor): User
    {
        return $rental->partyOf($actor) === Rental::OWNER ? $rental->renter : $rental->owner;
    }
}
