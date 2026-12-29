<?php

namespace App\Services;

use App\Data\Settlement;
use App\Enums\RentalStatus;
use App\Exceptions\RentalConflictException;
use App\Models\Rental;
use App\Models\User;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Throwable;

/** Fitur 8: pembatalan. Laporan tidak hadir ada di NoShowService. */
class RentalCancellationService
{
    private const CANCELLABLE = [
        RentalStatus::MENUNGGU_PERSETUJUAN,
        RentalStatus::DISETUJUI_MENUNGGU_BAYAR,
        RentalStatus::SIAP_COD,
    ];

    public function __construct(
        private readonly RentalTransition $transition,
        private readonly RefundPolicy $refunds,
    ) {}

    /** $actor harus penyewa atau pemilik sewa ini. */
    public function cancel(int $rentalId, User $actor, ?string $reason): Rental
    {
        return $this->transition->apply($rentalId, self::CANCELLABLE, function (Rental $rental) use ($actor, $reason): array {
            $settlement = $this->preview($rental, $actor);

            return [
                'status' => RentalStatus::DIBATALKAN_MANUAL,
                'cancelled_by' => $rental->partyOf($actor),
                'cancel_reason' => $reason,
                'cancelled_at' => now(),
                'refund_amount' => $settlement->refundAmount,
                'owner_compensation' => $settlement->ownerCompensation,
            ];
        });
    }

    /** Pembagian uang jika $actor membatalkan sekarang. */
    public function preview(Rental $rental, User $actor): Settlement
    {
        if (! in_array($rental->status, self::CANCELLABLE, true)) {
            throw new RentalConflictException('Sewa ini tidak bisa dibatalkan lagi.');
        }

        $party = $rental->partyOf($actor);

        if ($party === Rental::OWNER && $rental->status === RentalStatus::MENUNGGU_PERSETUJUAN) {
            throw new RentalConflictException('Pengajuan ini belum disetujui. Gunakan penolakan, bukan pembatalan.');
        }

        // Kalau tidak, pihak yang tidak datang bisa membatalkan untuk menghindari aturan no-show.
        if ($rental->status === RentalStatus::SIAP_COD && $rental->cod_at <= now()) {
            throw new RentalConflictException('Waktu COD sudah lewat. Gunakan laporan no-show.');
        }

        return $this->refunds->forCancellation($rental, $party, now());
    }

    /** Batalkan semua sewa yang batas waktunya lewat. Mengembalikan jumlah yang dibatalkan. */
    public function cancelExpired(): int
    {
        return $this->expire(RentalStatus::MENUNGGU_PERSETUJUAN, 'hold_expires_at', fn (Rental $rental) => $rental->cod_proposed_by === null
            ? 'Pemilik tidak merespons dalam 24 jam.'
            : 'Usulan titik COD tidak dijawab dalam 24 jam.')
            + $this->expire(RentalStatus::DISETUJUI_MENUNGGU_BAYAR, 'payment_expires_at', fn () => 'Batas waktu pembayaran terlewati.');
    }

    /**
     * Batalkan sewa akun yang diblokir, sebagai pemilik maupun penyewa, dengan uang kembali penuh.
     * Kalau penyewa sudah mengecek barang, sewanya dibiarkan karena barangnya mungkin sudah diserahkan.
     */
    public function cancelNotHandedOverOf(User $user): void
    {
        $statuses = self::CANCELLABLE;
        $ids = Rental::whereIn('status', $statuses)
            ->where(fn (Builder $query) => $query->where('owner_id', $user->id)->orWhere('renter_id', $user->id))
            ->pluck('id');

        $this->cancelBySystem($ids, $statuses, function (Rental $rental) use ($user): string {
            // Dicek setelah sewanya terkunci, karena checklist bisa baru saja diisi.
            if ($rental->handover?->pickupChecklist !== null) {
                throw new RentalConflictException('Barang sewa ini sudah dicek penyewa.');
            }

            return $rental->owner_id === $user->id ? 'Akun pemilik diblokir admin.' : 'Akun penyewa diblokir admin.';
        });
    }

    /** @param  Closure(Rental): string  $reason */
    private function expire(RentalStatus $status, string $deadline, Closure $reason): int
    {
        return $this->cancelBySystem(
            Rental::where('status', $status)->where($deadline, '<=', now())->pluck('id'),
            [$status],
            $reason,
        );
    }

    /**
     * @param  Collection<int, int>  $ids
     * @param  list<RentalStatus>  $from
     * @param  Closure(Rental): string  $reason
     */
    private function cancelBySystem(Collection $ids, array $from, Closure $reason): int
    {
        $cancelled = 0;

        foreach ($ids as $id) {
            try {
                $this->transition->apply($id, $from, fn (Rental $rental): array => [
                    'status' => RentalStatus::BATAL_OTOMATIS_SISTEM,
                    'cancelled_by' => Rental::SYSTEM,
                    'cancel_reason' => $reason($rental),
                    'cancelled_at' => now(),
                    'refund_amount' => $rental->paid_at === null ? 0 : $rental->rental_cost + $rental->deposit_amount,
                    'owner_compensation' => 0,
                ]);
                $cancelled++;
            } catch (RentalConflictException) {
                // Baru saja dibayar, ditanggapi, atau dibatalkan pengguna.
            } catch (Throwable $e) {
                // Satu sewa bermasalah tidak boleh menahan yang lain.
                report($e);
            }
        }

        return $cancelled;
    }
}
