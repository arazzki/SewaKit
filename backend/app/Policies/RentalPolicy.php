<?php

namespace App\Policies;

use App\Models\Rental;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class RentalPolicy
{
    /** Sewa milik orang lain diperlakukan seolah tidak ada (404). */
    public function view(User $user, Rental $rental): Response
    {
        return in_array($user->id, [$rental->renter_id, $rental->owner_id], true)
            ? Response::allow()
            : Response::denyAsNotFound();
    }

    /** Menyetujui atau menolak pengajuan. */
    public function decide(User $user, Rental $rental): Response
    {
        return match ($user->id) {
            $rental->owner_id => Response::allow(),
            $rental->renter_id => Response::deny('Hanya pemilik barang yang dapat menanggapi pengajuan.'),
            default => Response::denyAsNotFound(),
        };
    }

    /** Membayar sewa. */
    public function pay(User $user, Rental $rental): Response
    {
        return match ($user->id) {
            $rental->renter_id => Response::allow(),
            $rental->owner_id => Response::deny('Hanya penyewa yang dapat membayar sewa ini.'),
            default => Response::denyAsNotFound(),
        };
    }
}
