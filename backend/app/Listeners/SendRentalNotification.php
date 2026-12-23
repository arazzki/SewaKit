<?php

namespace App\Listeners;

use App\Enums\RentalStatus;
use App\Events\RentalStatusChanged;
use App\Models\Rental;
use App\Services\NotificationService;
use Throwable;

/** Memberi tahu pihak terkait setiap kali status sewa berubah. Terdaftar otomatis oleh Laravel. */
class SendRentalNotification
{
    public function __construct(private readonly NotificationService $notifications) {}

    public function handle(RentalStatusChanged $event): void
    {
        try {
            $this->notify($event->rental);
        } catch (Throwable $e) {
            // Status sewa sudah tersimpan, jadi gagal memberi tahu tidak boleh jadi error bagi pengguna.
            report($e);
        }
    }

    private function notify(Rental $rental): void
    {
        match ($rental->status) {
            RentalStatus::MENUNGGU_PERSETUJUAN => $this->notifications
                ->rentalRequested($rental->owner, $rental->renter->name, $rental->item_name, $rental->id),
            RentalStatus::DISETUJUI_MENUNGGU_BAYAR => $this->notifications
                ->rentalApproved($rental->renter, $rental->item_name, $rental->id),
            RentalStatus::DITOLAK => $this->notifications
                ->rentalRejected($rental->renter, $rental->item_name, $rental->id, $rental->reject_reason),
            RentalStatus::DIBATALKAN_MANUAL,
            RentalStatus::BATAL_OTOMATIS_SISTEM,
            RentalStatus::BATAL_NO_SHOW => $this->notifyCancelled($rental),
            // Pelunasan diberitahukan fitur 9; status lain milik fitur 6 dan 10.
            default => null,
        };
    }

    private function notifyCancelled(Rental $rental): void
    {
        $reason = $rental->cancel_reason;

        if ($rental->status === RentalStatus::BATAL_NO_SHOW) {
            $absent = $rental->no_show_party === Rental::RENTER ? 'Penyewa' : 'Pemilik';
            $reason = trim("{$absent} dilaporkan tidak datang saat COD. {$reason}");
        }

        foreach ([$rental->renter, $rental->owner] as $user) {
            $this->notifications->rentalCancelled($user, $rental->item_name, $rental->id, $reason);
        }
    }
}
