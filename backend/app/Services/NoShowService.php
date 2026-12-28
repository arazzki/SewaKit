<?php

namespace App\Services;

use App\Enums\RentalStatus;
use App\Exceptions\RentalConflictException;
use App\Models\Handover;
use App\Models\Rental;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

/**
 * Fitur 8: laporan tidak hadir saat COD.
 *
 * SIAP_COD ── laporan + foto ──▶ LAPORAN_NO_SHOW ── 24 jam tanpa bantahan ──▶ BATAL_NO_SHOW
 *                                      └─ dibantah ── Admin memutuskan siapa yang absen ──▶ BATAL_NO_SHOW
 *
 * Uangnya baru dibagi di BATAL_NO_SHOW.
 */
class NoShowService
{
    /** Lama menunggu di titik COD sebelum boleh melapor. */
    public const WAIT_MINUTES = 30;

    public const OBJECTION_HOURS = 24;

    /** Sewa lunas yang tidak dilanjutkan siapa pun ditutup setelah selama ini dari waktu COD. */
    public const ABANDONED_HOURS = 24;

    public function __construct(
        private readonly RentalTransition $transition,
        private readonly RefundPolicy $refunds,
    ) {}

    /** Pihak yang absen selalu lawan dari pelapor. $reporter harus penyewa atau pemilik sewa ini. */
    public function report(int $rentalId, User $reporter, UploadedFile $photo, ?string $notes): Rental
    {
        // Disk privat: foto ini bukti, bukan konten publik.
        $path = $photo->store('no-show', 'local')
            ?: throw new RuntimeException('Foto no-show gagal disimpan.');

        try {
            return $this->transition->apply($rentalId, [RentalStatus::SIAP_COD], function (Rental $rental) use ($reporter, $path, $notes): array {
                if ($rental->cod_at->addMinutes(self::WAIT_MINUTES) > now()) {
                    throw new RentalConflictException('No-show baru bisa dilaporkan 30 menit setelah waktu COD.');
                }

                return [
                    'status' => RentalStatus::LAPORAN_NO_SHOW,
                    'no_show_party' => $rental->partyOf($reporter) === Rental::OWNER ? Rental::RENTER : Rental::OWNER,
                    'no_show_photo_path' => $path,
                    'no_show_deadline_at' => now()->addHours(self::OBJECTION_HOURS),
                    'cancel_reason' => $notes,
                ];
            });
        } catch (RentalConflictException $e) {
            Storage::disk('local')->delete($path);

            throw $e;
        }
    }

    /** Bantahan dari pihak yang dilaporkan. $actor harus penyewa atau pemilik sewa ini. */
    public function object(int $rentalId, User $actor, string $reason): Rental
    {
        return $this->transition->apply($rentalId, [RentalStatus::LAPORAN_NO_SHOW], function (Rental $rental) use ($actor, $reason): array {
            if ($rental->no_show_disputed_at !== null) {
                throw new RentalConflictException('Laporan ini sudah menunggu keputusan Admin.');
            }
            abort_if($rental->partyOf($actor) !== $rental->no_show_party, 403, 'Hanya pihak yang dilaporkan yang bisa membantah.');
            if ($rental->no_show_deadline_at <= now()) {
                throw new RentalConflictException('Batas 24 jam untuk membantah sudah lewat.');
            }

            return ['no_show_objection' => $reason, 'no_show_disputed_at' => now()];
        });
    }

    /** $absentParty: Rental::RENTER atau Rental::OWNER. */
    public function resolve(int $rentalId, User $admin, string $absentParty, string $note): Rental
    {
        return $this->transition->apply($rentalId, [RentalStatus::LAPORAN_NO_SHOW], function (Rental $rental) use ($admin, $absentParty, $note): array {
            abort_if(in_array($admin->id, [$rental->renter_id, $rental->owner_id], true), 403, 'Anda pihak dalam laporan ini, jadi harus diputuskan Admin lain.');
            if ($rental->no_show_disputed_at === null) {
                throw new RentalConflictException('Laporan ini belum dibantah. Tunggu batas 24 jam.');
            }

            return [
                ...$this->close($rental, $absentParty),
                'no_show_resolution_note' => $note,
                'no_show_resolved_by_id' => $admin->id,
            ];
        });
    }

    /** Tutup laporan yang tidak dibantah dan sewa lunas yang tidak dilanjutkan. Mengembalikan jumlahnya. */
    public function settleOverdue(): int
    {
        return $this->each(
            Rental::where('status', RentalStatus::LAPORAN_NO_SHOW)
                ->whereNull('no_show_disputed_at')
                ->where('no_show_deadline_at', '<=', now()),
            RentalStatus::LAPORAN_NO_SHOW,
            function (Rental $rental): array {
                // Bisa baru saja dibantah.
                if ($rental->no_show_disputed_at !== null) {
                    throw new RentalConflictException('Laporan ini menunggu keputusan Admin.');
                }

                return $this->close($rental, $rental->no_show_party);
            },
        ) + $this->each(
            Rental::where('status', RentalStatus::SIAP_COD)
                ->whereNotNull('paid_at')
                ->where('cod_at', '<=', now()->subHours(self::ABANDONED_HOURS)),
            RentalStatus::SIAP_COD,
            $this->closeAbandoned(...),
        );
    }

    /** @return array<string, mixed> */
    private function closeAbandoned(Rental $rental): array
    {
        // Barangnya mungkin sudah berpindah tangan tanpa kode, jadi uangnya tidak boleh dibagi otomatis.
        $isChecked = Handover::where('rental_id', $rental->id)->whereHas('pickupChecklist')->exists();
        if ($isChecked) {
            return [
                'status' => RentalStatus::LAPORAN_NO_SHOW,
                'no_show_disputed_at' => now(),
                'cancel_reason' => 'Penyewa sudah mengecek barang, tetapi kode serah terima tidak pernah dimasukkan.',
            ];
        }

        return [
            'status' => RentalStatus::BATAL_OTOMATIS_SISTEM,
            'cancelled_by' => Rental::SYSTEM,
            'cancel_reason' => 'Tidak ada serah terima dalam 24 jam setelah waktu COD.',
            'cancelled_at' => now(),
            'refund_amount' => $rental->rental_cost + $rental->deposit_amount,
            'owner_compensation' => 0,
        ];
    }

    /** @return array<string, mixed> */
    private function close(Rental $rental, string $absentParty): array
    {
        $settlement = $this->refunds->forNoShow($rental, $absentParty);

        return [
            'status' => RentalStatus::BATAL_NO_SHOW,
            'no_show_party' => $absentParty,
            'cancelled_by' => Rental::SYSTEM,
            'cancelled_at' => now(),
            'refund_amount' => $settlement->refundAmount,
            'owner_compensation' => $settlement->ownerCompensation,
        ];
    }

    /**
     * @param  Builder<Rental>  $query
     * @param  callable(Rental): array<string, mixed>  $changes
     */
    private function each(Builder $query, RentalStatus $from, callable $changes): int
    {
        $settled = 0;

        foreach ($query->pluck('id') as $id) {
            try {
                $this->transition->apply($id, [$from], $changes(...));
                $settled++;
            } catch (RentalConflictException) {
                // Baru saja ditanggapi pengguna.
            } catch (Throwable $e) {
                // Satu sewa bermasalah tidak boleh menahan yang lain.
                report($e);
            }
        }

        return $settled;
    }
}
