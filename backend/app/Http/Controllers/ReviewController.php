<?php

namespace App\Http\Controllers;

use App\Contracts\RentalDirectory;
use App\Http\Requests\StoreReviewRequest;
use App\Http\Resources\ReviewResource;
use App\Models\Item;
use App\Models\Review;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;

class ReviewController extends Controller
{
    public function __construct(
        private readonly RentalDirectory $rentals,
        private readonly NotificationService $notifications,
    ) {}

    /** Daftar ulasan beserta ringkasan rating, bisa disaring per barang atau per pengguna yang diulas. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'item_id' => ['nullable', 'integer', 'min:1'],
            'user_id' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
        ]);

        // Ulasan pemilik tentang penyewa bukan penilaian barang, jadi tidak ikut di filter barang.
        $query = Review::query()
            ->when($filters['item_id'] ?? null, fn (Builder $q, $itemId) => $q
                ->where('item_id', $itemId)
                ->where('reviewer_role', Review::ROLE_PENYEWA))
            ->when($filters['user_id'] ?? null, fn (Builder $q, $userId) => $q->where('reviewee_id', $userId));

        $summary = $this->summarize(clone $query);

        $reviews = $query->with('reviewer')
            ->withCount('helpfulVoters')
            ->latest()
            ->latest('id')
            ->paginate((int) ($filters['per_page'] ?? 10))
            ->withQueryString();

        return ReviewResource::collection($reviews)->additional([
            'summary' => $summary,
            'subject' => $summary['total'] > 0 ? $this->subject($filters) : null,
        ]);
    }

    public function store(StoreReviewRequest $request): JsonResponse
    {
        $user = $request->user();
        $rental = $this->rentals->find($request->integer('rental_id'));

        // Pesan sama untuk sewa yang tidak ada maupun milik orang lain.
        if ($rental === null || ! in_array($user->id, [$rental->renterId, $rental->ownerId], true)) {
            return response()->json(['message' => 'Transaksi sewa tidak ditemukan.'], 404);
        }

        if (! $rental->isCompleted) {
            return response()->json(['message' => 'Ulasan hanya bisa diberikan setelah transaksi selesai.'], 422);
        }

        if (Review::where('rental_id', $rental->id)->where('reviewer_id', $user->id)->exists()) {
            return $this->alreadyReviewed();
        }

        $isRenter = $user->id === $rental->renterId;
        $imagePath = $request->file('image')?->store('reviews', 'public') ?: null;

        try {
            $review = Review::create([
                'rental_id' => $rental->id,
                'item_id' => $rental->itemId,
                'reviewer_id' => $user->id,
                'reviewee_id' => $isRenter ? $rental->ownerId : $rental->renterId,
                'reviewer_role' => $isRenter ? Review::ROLE_PENYEWA : Review::ROLE_PEMILIK,
                'rating' => $request->integer('rating'),
                'comment' => $request->string('comment')->toString(),
                'image_path' => $imagePath,
            ]);
        } catch (UniqueConstraintViolationException) {
            // Dua permintaan bersamaan: yang kalah tidak boleh meninggalkan foto yatim.
            if ($imagePath !== null) {
                Storage::disk('public')->delete($imagePath);
            }

            return $this->alreadyReviewed();
        }

        if ($isRenter) {
            Item::whereKey($rental->itemId)->update(['rating' => round((float) Review::where('item_id', $rental->itemId)
                ->where('reviewer_role', Review::ROLE_PENYEWA)
                ->avg('rating'), 1)]);
        }

        $this->notifications->reviewReceived($review->reviewee, $user->name, $review->rating, $rental->id);

        return $this->present($review)->response()->setStatusCode(201);
    }

    /** Hanya pihak yang diulas yang boleh menanggapi, satu kali. */
    public function reply(Request $request, Review $review): ReviewResource|JsonResponse
    {
        if ($request->user()->id !== $review->reviewee_id) {
            return response()->json(['message' => 'Hanya pihak yang diulas yang dapat menanggapi.'], 403);
        }

        $validated = $request->validate(['reply' => ['required', 'string', 'max:1000']]);

        // Kondisi whereNull membuat tanggapan pertama tidak tertimpa permintaan bersamaan.
        $updated = Review::whereKey($review->id)
            ->whereNull('reply')
            ->update(['reply' => $validated['reply'], 'replied_at' => now()]);

        if ($updated === 0) {
            return response()->json(['message' => 'Ulasan ini sudah ditanggapi.'], 409);
        }

        return $this->present($review->refresh());
    }

    /** Menambah atau mencabut tanda "Membantu", maksimal satu per pengguna. */
    public function toggleHelpful(Request $request, Review $review): JsonResponse
    {
        if ($request->user()->id === $review->reviewer_id) {
            return response()->json(['message' => 'Tidak bisa menandai ulasan sendiri.'], 403);
        }

        $changes = $review->helpfulVoters()->toggle([$request->user()->id]);

        return response()->json([
            'helpful' => $review->helpfulVoters()->count(),
            'isHelpful' => $changes['attached'] !== [],
        ]);
    }

    private function present(Review $review): ReviewResource
    {
        return new ReviewResource($review->load('reviewer')->loadCount('helpfulVoters'));
    }

    private function alreadyReviewed(): JsonResponse
    {
        return response()->json(['message' => 'Anda sudah mengulas transaksi ini.'], 409);
    }

    /**
     * Nama barang atau pengguna yang sedang disaring.
     *
     * @param  array<string, mixed>  $filters
     */
    private function subject(array $filters): ?string
    {
        return match (true) {
            isset($filters['item_id']) => Item::find($filters['item_id'])?->name,
            isset($filters['user_id']) => User::find($filters['user_id'])?->name,
            default => null,
        };
    }

    /** @return array{average: float, total: int, distribution: array<int, int>} */
    private function summarize(Builder $query): array
    {
        $counts = $query->selectRaw('rating, count(*) as total')->groupBy('rating')->pluck('total', 'rating');

        $distribution = [];
        $sum = 0;
        foreach (range(1, 5) as $star) {
            $distribution[$star] = (int) ($counts[$star] ?? 0);
            $sum += $star * $distribution[$star];
        }
        $total = array_sum($distribution);

        return [
            'average' => $total > 0 ? round($sum / $total, 1) : 0.0,
            'total' => $total,
            'distribution' => $distribution,
        ];
    }
}
