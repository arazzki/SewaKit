<?php

use App\Http\Controllers\Api\AdminDashboardController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CampusEmailController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\CodProposalController;
use App\Http\Controllers\DisputeController;
use App\Http\Controllers\FineBillController;
use App\Http\Controllers\FineBillReviewController;
use App\Http\Controllers\HandoverController;
use App\Http\Controllers\NoShowReviewController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\Owner\ItemController;
use App\Http\Controllers\Owner\WalletController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\RefundReviewController;
use App\Http\Controllers\RentalCancellationController;
use App\Http\Controllers\RentalController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\UserModerationController;
use App\Http\Controllers\WithdrawalReviewController;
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
Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:register');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');
    Route::middleware('throttle:password-reset')->group(function () {
        Route::post('/forgot-password', [PasswordResetController::class, 'sendLink']);
        Route::post('/reset-password', [PasswordResetController::class, 'reset']);
    });

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::put('/profile', [AuthController::class, 'updateProfile']);
        Route::put('/password', [AuthController::class, 'updatePassword'])->middleware('throttle:6,1');
        Route::post('/campus-email', [CampusEmailController::class, 'store'])->middleware('throttle:campus-email');
        Route::post('/campus-email/verify', [CampusEmailController::class, 'verify']);
        Route::post('/logout', [AuthController::class, 'logout']);
    });
});

Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/categories/{category}', [CategoryController::class, 'show']);

Route::middleware(['auth:sanctum', 'can:admin'])->prefix('admin')->group(function () {
    Route::get('/users', [UserModerationController::class, 'index']);
    Route::post('/users/{user}/block', [UserModerationController::class, 'block'])->whereNumber('user');
    Route::post('/users/{user}/unblock', [UserModerationController::class, 'unblock'])->whereNumber('user');
    Route::get('/dashboard', [AdminDashboardController::class, 'summary']);
    Route::get('/rentals', [AdminDashboardController::class, 'rentals']);
    Route::post('/categories', [CategoryController::class, 'store']);
    Route::put('/categories/{category}', [CategoryController::class, 'update']);
    Route::delete('/categories/{category}', [CategoryController::class, 'destroy']);
});

// Fitur 3 & 4 (Triansyah): Kelola Barang, Paket, Saldo & Penarikan Dana
Route::prefix('owner')->middleware('auth')->group(function () {
    Route::apiResource('items', ItemController::class)
        ->missing(fn () => response()->json(['message' => 'Barang tidak ditemukan.'], 404));

    Route::get('wallet', [WalletController::class, 'show']);
    Route::get('wallet/credits', [WalletController::class, 'credits']);
    Route::get('bank-account', [WalletController::class, 'bankAccount']);
    Route::put('bank-account', [WalletController::class, 'updateBankAccount']);
    Route::get('withdrawals', [WalletController::class, 'withdrawals']);
    Route::post('withdrawals', [WalletController::class, 'requestWithdrawal']);
});

Route::middleware(['auth', 'can:admin'])->prefix('admin/withdrawals')->group(function () {
    Route::get('/', [WithdrawalReviewController::class, 'index']);
    Route::post('/{withdrawal}/approve', [WithdrawalReviewController::class, 'approve'])->whereNumber('withdrawal');
    Route::post('/{withdrawal}/reject', [WithdrawalReviewController::class, 'reject'])->whereNumber('withdrawal');
});

// Fitur 5 & 6 (Rayvan): Katalog, Pencarian, Serah Terima & Pengembalian
Route::prefix('catalog')->group(function () {
    Route::get('/categories', [CatalogController::class, 'categories']);
    Route::get('/filters', [CatalogController::class, 'filters']);
    Route::get('/items', [CatalogController::class, 'index']);
    Route::get('/photos/{file}', [CatalogController::class, 'photo'])
        ->where('file', '[A-Za-z0-9]+\.[a-z]+')
        ->name('catalog.photos.show');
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
        Route::post('/{handover}/return/claim', [HandoverController::class, 'claimReturn']);
        Route::post('/{handover}/return/deny', [HandoverController::class, 'denyReturn']);
        Route::post('/{handover}/return/checklist', [HandoverController::class, 'returnChecklist']);
        Route::post('/{handover}/return/confirm', [HandoverController::class, 'confirmReturn']);
        Route::post('/{handover}/return/dispute', [HandoverController::class, 'dispute']);
        Route::get('/{handover}/photos/{photo}', [HandoverController::class, 'photo'])->name('handovers.photos.show');
    });

// Fitur 7 & 8 (Ariq): Pengajuan Sewa, Persetujuan, Pembatalan & No-Show
Route::prefix('rentals')->group(function () {
    Route::get('/availability', [RentalController::class, 'availability']);

    Route::middleware('auth')->group(function () {
        Route::get('/', [RentalController::class, 'index']);
        Route::post('/', [RentalController::class, 'store']);
        Route::get('/{rental}', [RentalController::class, 'show'])->whereNumber('rental');
        Route::post('/{rental}/approve', [RentalController::class, 'approve'])->whereNumber('rental');
        Route::post('/{rental}/reject', [RentalController::class, 'reject'])->whereNumber('rental');

        Route::post('/{rental}/cod-proposal', [CodProposalController::class, 'store'])->whereNumber('rental');
        Route::post('/{rental}/cod-proposal/accept', [CodProposalController::class, 'accept'])->whereNumber('rental');
        Route::post('/{rental}/cod-proposal/decline', [CodProposalController::class, 'decline'])->whereNumber('rental');

        Route::get('/{rental}/cancellation-preview', [RentalCancellationController::class, 'preview'])->whereNumber('rental');
        Route::post('/{rental}/cancel', [RentalCancellationController::class, 'cancel'])->whereNumber('rental');
        Route::post('/{rental}/no-show', [RentalCancellationController::class, 'noShow'])->whereNumber('rental');
        Route::post('/{rental}/no-show/objection', [RentalCancellationController::class, 'objectNoShow'])->whereNumber('rental');
        Route::get('/{rental}/no-show/photo', [RentalCancellationController::class, 'noShowPhoto'])->whereNumber('rental');
    });
});

Route::middleware(['auth', 'can:admin'])->prefix('admin/no-shows')->group(function () {
    Route::get('/', [NoShowReviewController::class, 'index']);
    Route::post('/{rental}/resolve', [NoShowReviewController::class, 'resolve'])->whereNumber('rental');
});

// Fitur 9 & 10 (Fiqri): Pembayaran Xendit, Deposit, Denda & Sengketa
Route::prefix('payments')->group(function () {
    Route::post('/webhook/xendit', [PaymentController::class, 'webhook']);
    Route::middleware('auth')->whereNumber('rental')->group(function () {
        Route::post('/rentals/{rental}/invoice', [PaymentController::class, 'invoice']);
        Route::post('/rentals/{rental}/check', [PaymentController::class, 'check']);
    });
});

Route::middleware(['auth', 'can:admin'])->prefix('admin/refunds')->group(function () {
    Route::get('/', [RefundReviewController::class, 'index']);
    Route::post('/{payment}/retry', [RefundReviewController::class, 'retry'])->whereNumber('payment');
    Route::post('/{payment}/manual', [RefundReviewController::class, 'manual'])->whereNumber('payment');
});

Route::prefix('fine-bills')->middleware('auth')->whereNumber('bill')->group(function () {
    Route::get('/', [FineBillController::class, 'index']);
    Route::post('/{bill}/invoice', [FineBillController::class, 'invoice']);
    Route::post('/{bill}/check', [FineBillController::class, 'check']);
});

Route::middleware(['auth', 'can:admin'])->prefix('admin/fine-bills')->group(function () {
    Route::get('/', [FineBillReviewController::class, 'index']);
    Route::post('/{bill}/waive', [FineBillReviewController::class, 'waive'])->whereNumber('bill');
});

Route::middleware(['auth', 'can:admin'])->prefix('admin/disputes')->group(function () {
    Route::get('/', [DisputeController::class, 'index']);
    Route::post('/{handover}/resolve', [DisputeController::class, 'resolve'])->whereNumber('handover');
});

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
