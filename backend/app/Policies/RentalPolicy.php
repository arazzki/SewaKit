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
}
