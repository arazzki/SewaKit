<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Fitur 8: batalkan pengajuan dan pesanan yang melewati batas waktu.
// Kunci 5 menit supaya proses yang mati tidak menghentikan pembatalan seharian.
Schedule::command('rentals:cancel-expired')
    ->everyMinute()
    ->withoutOverlapping(5);
