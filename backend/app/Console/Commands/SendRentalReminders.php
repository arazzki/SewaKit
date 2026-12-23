<?php

namespace App\Console\Commands;

use App\Contracts\RentalDirectory;
use App\Models\User;
use App\Services\NotificationService;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;

class SendRentalReminders extends Command
{
    protected $signature = 'rentals:send-reminders';

    protected $description = 'Kirim pengingat pengembalian H-1 dan pemberitahuan sewa yang terlambat';

    public function handle(RentalDirectory $rentals, NotificationService $notifications): int
    {
        $today = CarbonImmutable::today(NotificationService::TIMEZONE);
        $reminders = 0;
        $overdue = 0;

        foreach ($rentals->activeEndingOn($today->addDay()) as $rental) {
            if ($renter = User::find($rental->renterId)) {
                $sent = $notifications->returnReminder($renter, $rental->itemName, $rental->id, $rental->endDate);
                $reminders += (int) $sent->wasRecentlyCreated;
            }
        }

        foreach ($rentals->activeEndedBefore($today) as $rental) {
            foreach (User::findMany([$rental->renterId, $rental->ownerId]) as $user) {
                $sent = $notifications->overdue($user, $rental->itemName, $rental->id, $rental->endDate);
                $overdue += (int) $sent->wasRecentlyCreated;
            }
        }

        $this->info("Pengingat H-1: {$reminders}, pemberitahuan terlambat: {$overdue}.");

        return self::SUCCESS;
    }
}
