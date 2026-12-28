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

// Fitur 6 & 8: selesaikan sewa lunas yang tidak ditanggapi, supaya uangnya tidak tertahan terus.
Schedule::command('rentals:settle-overdue')
    ->everyMinute()
    ->withoutOverlapping(5);

// Fitur 9: susulkan pembayaran yang webhook-nya tidak sampai dan kirim pengembalian dana.
Schedule::command('payments:reconcile')
    ->everyMinute()
    ->withoutOverlapping(5);

// Fitur 12: pengingat pengembalian H-1 dan sewa terlambat
Schedule::command('rentals:send-reminders')
    ->dailyAt('08:00')
    ->timezone('Asia/Jakarta')
    ->withoutOverlapping();
