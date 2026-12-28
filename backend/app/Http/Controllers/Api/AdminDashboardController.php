<?php

namespace App\Http\Controllers\Api;

use App\Enums\RentalStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\AdminRentalResource;
use App\Models\Handover;
use App\Models\Item;
use App\Models\Rental;
use App\Models\User;
use App\Services\NotificationService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Fitur 2: ringkasan dan pantauan transaksi untuk admin. Hanya membaca data. */
class AdminDashboardController extends Controller
{
    /** Barang sedang di tangan penyewa atau pengembaliannya belum tuntas. */
    private const ACTIVE = [
        RentalStatus::DISEWA,
        RentalStatus::MENUNGGU_KONFIRMASI_PENGEMBALIAN,
    ];

    /** Sudah dibayar penyewa, tapi uangnya belum dibagi ke siapa pun. */
    private const FUNDS_HELD = [
        RentalStatus::SIAP_COD,
        RentalStatus::LAPORAN_NO_SHOW,
        RentalStatus::SENGKETA,
        ...self::ACTIVE,
    ];

    /** Rentang hitungan titik COD. */
    private const COD_DAYS = 30;

    public function summary(): JsonResponse
    {
        $students = User::where('role', 'mahasiswa');
        $today = CarbonImmutable::today(NotificationService::TIMEZONE)->toDateString();

        return response()->json(['data' => [
            'users' => [
                'total' => (clone $students)->count(),
                'newThisWeek' => (clone $students)->where('created_at', '>=', now()->subWeek())->count(),
            ],
            'items' => [
                'total' => Item::count(),
                'active' => Item::active()->count(),
            ],
            'rentals' => [
                'active' => Rental::whereIn('status', self::ACTIVE)->count(),
                'overdue' => Rental::where('status', RentalStatus::DISEWA)->whereDate('end_date', '<', $today)->count(),
            ],
            'heldFunds' => (int) Rental::whereIn('status', self::FUNDS_HELD)->sum(DB::raw('rental_cost + deposit_amount')),
            'codLocations' => Handover::query()
                ->where('picked_up_at', '>=', now()->subDays(self::COD_DAYS))
                ->selectRaw('cod_location, count(*) as total')
                ->groupBy('cod_location')
                ->orderByDesc('total')
                ->orderBy('cod_location')
                ->get()
                ->map(fn (Handover $row) => ['location' => $row->cod_location, 'count' => (int) $row->total]),
        ]]);
    }

    /** Semua sewa, terbaru lebih dulu. */
    public function rentals(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'status' => ['nullable', 'array'],
            'status.*' => [Rule::enum(RentalStatus::class)],
        ]);

        return AdminRentalResource::collection(
            Rental::with(['owner', 'renter'])
                ->when($filters['status'] ?? null, fn (Builder $query, array $statuses) => $query->whereIn('status', $statuses))
                ->latest()
                ->latest('id')
                ->paginate(15)
                ->withQueryString()
        );
    }
}
