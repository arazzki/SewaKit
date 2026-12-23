<?php

use App\Http\Controllers\CatalogController;
use App\Http\Controllers\HandoverController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\ReviewController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| SewaKit REST API Routes
|--------------------------------------------------------------------------
| Base URL: http://localhost:8000/api
*/

Route::get('/health', function () {
    return response()->json([
        'status' => 'ok',
        'app' => 'SewaKit API',
        'timestamp' => now()->toIso8601String(),
    ]);
});

// Fitur 1 & 2 (Azriel): Login, Manajemen Akun, Kategori & Dashboard Admin
// Route::prefix('auth')->group(function () { ... });

// Fitur 3 & 4 (Triansyah): Kelola Barang, Paket, Saldo & Penarikan Dana
// Route::prefix('owner')->group(function () { ... });

// Fitur 5 & 6 (Rayvan): Katalog, Pencarian, Serah Terima & Pengembalian
Route::prefix('catalog')->group(function () {
    Route::get('/categories', [CatalogController::class, 'categories']);
    Route::get('/filters', [CatalogController::class, 'filters']);
    Route::get('/items', [CatalogController::class, 'index']);
    Route::get('/items/{item}', [CatalogController::class, 'show'])
        ->missing(fn () => response()->json(['message' => 'Barang tidak ditemukan.'], 404));
    Route::get('/items/{item}/availability', [CatalogController::class, 'availability'])
        ->missing(fn () => response()->json(['message' => 'Barang tidak ditemukan.'], 404));
});

Route::prefix('handovers')
    ->middleware('auth')
    ->whereNumber(['handover', 'photo'])
    ->missing(fn () => response()->json(['message' => 'Serah terima tidak ditemukan.'], 404))
    ->group(function () {
        Route::get('/', [HandoverController::class, 'index']);
        Route::get('/{handover}', [HandoverController::class, 'show']);
        Route::post('/{handover}/pickup/checklist', [HandoverController::class, 'pickupChecklist']);
        Route::post('/{handover}/pickup/confirm', [HandoverController::class, 'confirmPickup']);
        Route::post('/{handover}/return/checklist', [HandoverController::class, 'returnChecklist']);
        Route::post('/{handover}/return/confirm', [HandoverController::class, 'confirmReturn']);
        Route::post('/{handover}/return/dispute', [HandoverController::class, 'dispute']);
        Route::get('/{handover}/photos/{photo}', [HandoverController::class, 'photo'])->name('handovers.photos.show');
    });

// Fitur 7 & 8 (Ariq): Pengajuan Sewa, Persetujuan, Pembatalan & No-Show
// Route::prefix('rentals')->group(function () { ... });

// Fitur 9 & 10 (Fiqri): Pembayaran Xendit, Deposit, Denda & Sengketa
// Route::prefix('payments')->group(function () { ... });

// Fitur 11 & 12 (Alwan): Rating, Ulasan, Notifikasi & Pengingat
Route::prefix('reviews')->group(function () {
    Route::get('/', [ReviewController::class, 'index']);

    Route::middleware('auth')->group(function () {
        Route::post('/', [ReviewController::class, 'store']);
        Route::post('/{review}/reply', [ReviewController::class, 'reply'])->whereNumber('review');
        Route::post('/{review}/helpful', [ReviewController::class, 'toggleHelpful'])->whereNumber('review');
    });
});

Route::prefix('notifications')->middleware('auth')->group(function () {
    Route::get('/', [NotificationController::class, 'index']);
    Route::get('/unread-count', [NotificationController::class, 'unreadCount']);
    Route::patch('/read-all', [NotificationController::class, 'markAllAsRead']);
    Route::patch('/{notificationId}/read', [NotificationController::class, 'markAsRead'])->whereNumber('notificationId');
    Route::delete('/{notificationId}', [NotificationController::class, 'destroy'])->whereNumber('notificationId');
});
