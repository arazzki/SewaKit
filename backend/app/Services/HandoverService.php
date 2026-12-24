<?php

namespace App\Services;

use App\Enums\HandoverStatus;
use App\Enums\RentalStatus;
use App\Exceptions\RentalConflictException;
use App\Models\Handover;
use App\Models\HandoverChecklist;
use App\Models\HandoverPhoto;
use App\Models\Rental;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Aturan alur Fitur 6 (Serah Terima dan Pengembalian):
 *
 * SIAP_COD ── penyewa isi checklist + foto ── pemilik masukkan kode ──▶ DISEWA
 * DISEWA ── pemilik isi checklist pengembalian + foto ──▶ MENUNGGU_KONFIRMASI_PENGEMBALIAN
 * MENUNGGU_... ── penyewa setuju ──▶ SELESAI
 *              └─ penyewa tidak setuju ──▶ SENGKETA ── Admin memutuskan denda ──▶ SELESAI (Fitur 10)
 *
 * Status sewa (Fitur 7) selalu mengikuti status serah terima; lihat locked().
 */
class HandoverService
{
    public function __construct(
        private readonly NotificationService $notifications,
        private readonly RentalTransition $rentals,
        private readonly FinePolicy $fines,
    ) {}

    /**
     * Buka serah terima untuk sewa yang sudah dibayar.
     * Dipanggil Fitur 7/9 saat status sewa menjadi lunas (siap COD).
     *
     * @param  list<array{id: string, name: string}>  $components  kelengkapan yang dicek
     */
    public function open(
        int $rentalId,
        User $owner,
        User $renter,
        string $itemName,
        CarbonImmutable $startDate,
        CarbonImmutable $endDate,
        string $codLocation,
        int $depositAmount,
        array $components = [],
        ?int $itemId = null,
        ?string $codTime = null,
    ): Handover {
        return Handover::firstOrCreate(['rental_id' => $rentalId], [
            'item_id' => $itemId,
            'item_name' => $itemName,
            'owner_id' => $owner->id,
            'renter_id' => $renter->id,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'cod_location' => $codLocation,
            'cod_time' => $codTime,
            'deposit_amount' => $depositAmount,
            'components' => $components !== [] ? $components : [['id' => 'unit', 'name' => $itemName]],
            'code' => self::newCode(),
            'status' => HandoverStatus::SiapCod,
        ]);
    }

    public static function newCode(): string
    {
        return str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);
    }

    /**
     * Langkah 1: penyewa mencatat kondisi barang yang diterima.
     *
     * @param  list<array{component_id: string, condition: string, note?: string|null}>  $entries
     * @param  list<UploadedFile>  $photos
     */
    public function submitPickupChecklist(Handover $handover, User $user, array $entries, ?string $note, array $photos): Handover
    {
        return $this->locked($handover, function (Handover $handover) use ($user, $entries, $note, $photos) {
            $this->ensureRole($handover, $user, Handover::ROLE_RENTER, 'Checklist serah terima diisi oleh penyewa.');
            $this->ensureStatus($handover, HandoverStatus::SiapCod);
            abort_if($handover->pickupChecklist()->exists(), 409, 'Checklist serah terima sudah diisi.');

            $this->storeChecklist($handover, $user, HandoverChecklist::STAGE_PICKUP, $entries, $note, $photos);
            $this->notify($handover->owner, $handover, 'Penyewa sudah mengecek barang',
                "{$user->name} sudah mengisi checklist untuk {$handover->item_name}. Minta kode serah terima dari penyewa, lalu masukkan di aplikasi.");

            return $handover;
        });
    }

    /** Langkah 2: pemilik memasukkan kode yang tampil di aplikasi penyewa. */
    public function confirmPickup(Handover $handover, User $user, string $code): Handover
    {
        return $this->locked($handover, function (Handover $handover) use ($user, $code) {
            $this->ensureRole($handover, $user, Handover::ROLE_OWNER, 'Kode serah terima dimasukkan oleh pemilik barang.');
            $this->ensureStatus($handover, HandoverStatus::SiapCod);
            abort_unless($handover->pickupChecklist()->exists(), 409, 'Penyewa belum mengisi checklist serah terima.');
            abort_unless(hash_equals($handover->code, $code), 422, 'Kode serah terima salah.');

            $handover->update(['status' => HandoverStatus::Disewa, 'picked_up_at' => now()]);
            $this->notify($handover->renter, $handover, 'Serah terima berhasil',
                "{$handover->item_name} resmi kamu sewa. Kembalikan paling lambat {$handover->end_date->locale('id')->translatedFormat('j F Y')}.");

            return $handover;
        });
    }

    /**
     * Langkah 3: pemilik mencatat kondisi barang yang dikembalikan.
     * Keterlambatan dihitung dari tanggal selesai sewa sampai hari ini (WIB).
     *
     * @param  list<array{component_id: string, condition: string, note?: string|null}>  $entries
     * @param  list<UploadedFile>  $photos
     */
    public function submitReturnChecklist(Handover $handover, User $user, array $entries, ?string $note, array $photos): Handover
    {
        return $this->locked($handover, function (Handover $handover) use ($user, $entries, $note, $photos) {
            $this->ensureRole($handover, $user, Handover::ROLE_OWNER, 'Checklist pengembalian diisi oleh pemilik barang.');
            $this->ensureStatus($handover, HandoverStatus::Disewa);

            $this->storeChecklist($handover, $user, HandoverChecklist::STAGE_RETURN, $entries, $note, $photos);

            // Bandingkan tanggal kalender di zona WIB, bukan jam, supaya tidak meleset karena UTC.
            $today = CarbonImmutable::today(NotificationService::TIMEZONE);
            $due = CarbonImmutable::parse($handover->end_date->toDateString(), NotificationService::TIMEZONE);
            $lateDays = max(0, (int) round($due->diffInDays($today, false)));
            $handover->update([
                'status' => HandoverStatus::MenungguKonfirmasiPengembalian,
                'late_days' => $lateDays,
                'late_fine' => $this->fines->late($handover->rental, $lateDays),
                'damage_fine' => $this->fines->damage($handover),
                'returned_at' => now(),
            ]);
            $this->notify($handover->renter, $handover, 'Cek hasil pengembalian',
                "Pemilik sudah mencatat kondisi {$handover->item_name} saat dikembalikan. Setujui atau ajukan keberatan di aplikasi.");

            return $handover;
        });
    }

    /** Langkah 4a: penyewa setuju dengan checklist pengembalian. */
    public function confirmReturn(Handover $handover, User $user): Handover
    {
        return $this->locked($handover, function (Handover $handover) use ($user) {
            $this->ensureRole($handover, $user, Handover::ROLE_RENTER, 'Pengembalian dikonfirmasi oleh penyewa.');
            $this->ensureStatus($handover, HandoverStatus::MenungguKonfirmasiPengembalian);

            $this->complete($handover, $handover->fine());
            $this->notify($handover->owner, $handover, 'Sewa selesai',
                "{$user->name} menyetujui hasil pengembalian {$handover->item_name}. Transaksi selesai.");
            $this->notify($handover->renter, $handover, 'Deposit dikembalikan', $this->depositMessage($handover));

            return $handover;
        });
    }

    /** Langkah 4b: penyewa tidak setuju, masuk sengketa untuk diputuskan Admin. */
    public function dispute(Handover $handover, User $user, string $reason): Handover
    {
        return $this->locked($handover, function (Handover $handover) use ($user, $reason) {
            $this->ensureRole($handover, $user, Handover::ROLE_RENTER, 'Keberatan diajukan oleh penyewa.');
            $this->ensureStatus($handover, HandoverStatus::MenungguKonfirmasiPengembalian);

            $handover->update([
                'status' => HandoverStatus::Sengketa,
                'dispute_reason' => $reason,
                'disputed_at' => now(),
            ]);
            $this->notify($handover->owner, $handover, 'Penyewa mengajukan keberatan',
                "{$user->name} tidak setuju dengan checklist pengembalian {$handover->item_name}. Admin akan memeriksa dan memutuskan.");

            return $handover;
        });
    }

    /** Langkah 5 (Fitur 10): Admin menentukan denda akhir. $fine tidak boleh melebihi deposit. */
    public function resolveDispute(Handover $handover, User $admin, int $fine, string $note): Handover
    {
        return $this->locked($handover, function (Handover $handover) use ($admin, $fine, $note) {
            abort_if($handover->roleOf($admin) !== null, 403, 'Anda pihak dalam sengketa ini, jadi harus diputuskan Admin lain.');
            $this->ensureStatus($handover, HandoverStatus::Sengketa);

            $this->complete($handover, $fine, ['resolution_note' => $note, 'resolved_by_id' => $admin->id]);
            foreach ([$handover->renter, $handover->owner] as $user) {
                $this->notify($user, $handover, 'Sengketa diputuskan', $this->depositMessage($handover)." Alasan Admin: {$note}");
            }

            return $handover;
        });
    }

    /** @param  array<string, mixed>  $extra */
    private function complete(Handover $handover, int $fine, array $extra = []): void
    {
        $handover->update([
            'status' => HandoverStatus::Selesai,
            'completed_at' => now(),
            'fine_amount' => $fine,
            ...$extra,
        ]);
    }

    private function depositMessage(Handover $handover): string
    {
        $rupiah = fn (int $amount): string => 'Rp'.number_format($amount, 0, ',', '.');

        return "Denda {$handover->item_name}: {$rupiah($handover->fine_amount)}. "
            ."Deposit yang kembali ke penyewa: {$rupiah($handover->deposit_amount - $handover->fine_amount)}.";
    }

    /**
     * Pembagian akhir uang sewa. Dana penyewa dikirim Fitur 9, bagian pemilik masuk saldo (Fitur 4).
     *
     * @return array<string, int>
     */
    private function settlement(Rental $rental, Handover $handover): array
    {
        return [
            'refund_amount' => $rental->deposit_amount - $handover->fine_amount,
            'owner_compensation' => $rental->rental_cost + $handover->fine_amount,
        ];
    }

    /**
     * Jalankan perubahan di dalam transaksi dengan baris yang dikunci,
     * supaya dua permintaan bersamaan tidak mengubah status dua kali.
     * Kalau status serah terima berubah, status sewanya ikut diubah di transaksi yang sama.
     *
     * @param  callable(Handover): Handover  $callback
     */
    private function locked(Handover $handover, callable $callback): Handover
    {
        $result = DB::transaction(function () use ($handover, $callback) {
            // Sewa dikunci lebih dulu, sama seperti pembatalan dan no-show, supaya tidak saling menunggu.
            // Data contoh HandoverSeeder tidak punya baris sewa.
            $rental = Rental::query()->lockForUpdate()->find($handover->rental_id);
            $fresh = Handover::query()->lockForUpdate()->findOrFail($handover->id);
            $from = $fresh->status;
            if ($rental !== null) {
                $this->ensureInSync($rental, $from);
            }

            $result = $callback($fresh);
            if ($rental !== null && $result->status !== $from) {
                $this->rentals->apply($rental->id, [$rental->status], fn (): array => [
                    'status' => RentalStatus::from($result->status->value),
                    ...($result->status === HandoverStatus::Selesai ? $this->settlement($rental, $result) : []),
                ]);
            }

            return $result;
        });

        return $result->fresh(['owner', 'renter', 'pickupChecklist.photos', 'returnChecklist.photos']);
    }

    private function ensureInSync(Rental $rental, HandoverStatus $status): void
    {
        if (in_array($rental->status, RentalStatus::CANCELLED, true)) {
            throw new RentalConflictException('Sewa ini sudah dibatalkan.');
        }
        if ($rental->status->value !== $status->value) {
            throw new RentalConflictException('Status sewa sudah berubah. Muat ulang halaman.');
        }
    }

    private function ensureRole(Handover $handover, User $user, string $role, string $message): void
    {
        abort_unless($handover->roleOf($user) === $role, 403, $message);
    }

    private function ensureStatus(Handover $handover, HandoverStatus $expected): void
    {
        abort_unless(
            $handover->status === $expected,
            409,
            "Langkah ini hanya bisa dilakukan saat status {$expected->label()}. Status sekarang: {$handover->status->label()}.",
        );
    }

    /**
     * @param  list<array{component_id: string, condition: string, note?: string|null}>  $entries
     * @param  list<UploadedFile>  $photos
     */
    private function storeChecklist(Handover $handover, User $user, string $stage, array $entries, ?string $note, array $photos): void
    {
        $checklist = $handover->checklists()->create([
            'stage' => $stage,
            'filled_by_id' => $user->id,
            'entries' => array_map(fn (array $entry) => [
                'component_id' => (string) $entry['component_id'],
                'condition' => $entry['condition'],
                'note' => trim((string) ($entry['note'] ?? '')),
            ], $entries),
            'general_note' => $note !== null && trim($note) !== '' ? trim($note) : null,
        ]);

        $stored = [];
        try {
            foreach ($photos as $photo) {
                $path = $photo->store("handovers/{$handover->id}/{$stage}", HandoverPhoto::DISK);
                $stored[] = $path;
                $checklist->photos()->create([
                    'path' => $path,
                    'original_name' => mb_substr($photo->getClientOriginalName(), 0, 255),
                ]);
            }
        } catch (Throwable $e) {
            Storage::disk(HandoverPhoto::DISK)->delete($stored);

            throw $e;
        }
    }

    private function notify(User $user, Handover $handover, string $title, string $message): void
    {
        // Notifikasi di aplikasi saja (tanpa email), sesuai cakupan Fitur 12.
        $this->notifications->send($user, 'transaksi', $title, $message, $handover->rental_id, email: false);
    }
}
