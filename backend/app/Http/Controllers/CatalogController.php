<?php

namespace App\Http\Controllers;

use App\Contracts\ItemSchedule;
use App\Data\ScheduleSlot;
use App\Http\Requests\CatalogSearchRequest;
use App\Http\Resources\CategoryResource;
use App\Http\Resources\ItemResource;
use App\Models\Category;
use App\Models\Item;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Fitur 5: Katalog dan Pencarian (PIC: Rayvan).
 *
 * Semua endpoint di sini publik dan hanya membaca data.
 */
class CatalogController extends Controller
{
    public function __construct(private readonly ItemSchedule $schedule) {}

    /** GET /api/catalog/categories */
    public function categories(): AnonymousResourceCollection
    {
        $categories = Category::query()
            ->withCount(['items' => fn (Builder $query) => $query->where('is_active', true)])
            ->orderBy('name')
            ->get();

        return CategoryResource::collection($categories);
    }

    /** GET /api/catalog/filters: pilihan untuk panel filter katalog. */
    public function filters(): JsonResponse
    {
        $active = Item::query()->active();

        return response()->json([
            'data' => [
                'categories' => CategoryResource::collection(
                    Category::query()
                        ->withCount(['items' => fn (Builder $query) => $query->where('is_active', true)])
                        ->orderBy('name')
                        ->get(),
                ),
                'codLocations' => (clone $active)->distinct()->orderBy('cod_location')->pluck('cod_location'),
                'priceRange' => [
                    'min' => (int) (clone $active)->min('price_per_day'),
                    'max' => (int) (clone $active)->max('price_per_day'),
                ],
                'sorts' => CatalogSearchRequest::SORTS,
            ],
        ]);
    }

    /** GET /api/catalog/items */
    public function index(CatalogSearchRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();

        $query = Item::query()->active()->with(['owner' => fn ($owner) => $owner->withReputation(), 'category']);

        if (filled($filters['q'] ?? null)) {
            $this->applyKeyword($query, $filters['q']);
        }

        if (filled($filters['category'] ?? null)) {
            $query->whereHas('category', fn (Builder $q) => $q->where('slug', $filters['category']));
        }

        if (filled($filters['location'] ?? null)) {
            $query->where('cod_location', $filters['location']);
        }

        if (isset($filters['min_price'])) {
            $query->where('price_per_day', '>=', $filters['min_price']);
        }

        if (isset($filters['max_price'])) {
            $query->where('price_per_day', '<=', $filters['max_price']);
        }

        if ($request->boolean('available')) {
            $query->where('units_available', '>', 0);
        }

        if (filled($filters['start_date'] ?? null)) {
            $busy = $this->schedule->busyItemIds(
                CarbonImmutable::parse($filters['start_date']),
                CarbonImmutable::parse($filters['end_date']),
            );
            $query->whereNotIn('id', $busy)->where('units_available', '>', 0);
        }

        $this->applySort($query, $filters['sort'] ?? 'recommended');

        $items = $query->paginate($filters['per_page'] ?? 12)->withQueryString();

        return ItemResource::collection($items);
    }

    /** GET /api/catalog/items/{item} */
    public function show(Item $item): ItemResource
    {
        abort_unless($item->is_active, 404, 'Barang tidak ditemukan.');

        return new ItemResource($item->load(['owner', 'category']));
    }

    /** GET /api/catalog/photos/{file}: foto barang yang diunggah pemilik. */
    public function photo(string $file): StreamedResponse
    {
        $path = "items/{$file}";
        abort_unless(Storage::disk(Item::PHOTO_DISK)->exists($path), 404, 'Foto tidak ditemukan.');

        // Nama berkas acak dan isinya tidak pernah berubah, jadi aman disimpan browser.
        return Storage::disk(Item::PHOTO_DISK)->response($path, headers: [
            'Cache-Control' => 'public, max-age=604800, immutable',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /** GET /api/catalog/items/{item}/availability?month=2026-12 */
    public function availability(Request $request, Item $item): JsonResponse
    {
        abort_unless($item->is_active, 404, 'Barang tidak ditemukan.');

        $validated = $request->validate([
            'month' => ['nullable', 'date_format:Y-m'],
        ]);

        $monthStart = isset($validated['month'])
            ? CarbonImmutable::createFromFormat('!Y-m', $validated['month'])
            : CarbonImmutable::today()->startOfMonth();
        $monthEnd = $monthStart->endOfMonth()->startOfDay();
        $today = CarbonImmutable::today();

        $slots = [];
        foreach ($this->schedule->slotsFor($item, $monthStart, $monthEnd) as $slot) {
            $slots[$slot->date->toDateString()] = $slot;
        }

        $days = [];
        for ($date = $monthStart; $date <= $monthEnd; $date = $date->addDay()) {
            /** @var ScheduleSlot|null $slot */
            $slot = $slots[$date->toDateString()] ?? null;

            $days[] = [
                'date' => $date->toDateString(),
                'day' => $date->day,
                'status' => match (true) {
                    $date->lt($today) => 'past',
                    $slot !== null => $slot->status,
                    default => 'available',
                },
                'note' => $slot?->note,
            ];
        }

        return response()->json([
            'data' => [
                'item' => $item->slug,
                'month' => $monthStart->format('Y-m'),
                'days' => $days,
            ],
        ]);
    }

    /** @param Builder<Item> $query */
    private function applyKeyword(Builder $query, string $keyword): void
    {
        // Karakter '!' dipakai sebagai escape (bukan backslash) agar sama di PostgreSQL dan SQLite.
        $escaped = str_replace(['!', '%', '_'], ['!!', '!%', '!_'], mb_strtolower(trim($keyword)));
        $like = '%'.$escaped.'%';
        $match = fn (string $column) => ["LOWER({$column}) LIKE ? ESCAPE '!'", [$like]];

        $query->where(function (Builder $q) use ($match) {
            foreach (['items.name', 'items.sku', 'items.description'] as $column) {
                $q->orWhereRaw(...$match($column));
            }
            $q->orWhereHas('owner', fn (Builder $owner) => $owner->whereRaw(...$match('name')))
                ->orWhereHas('category', fn (Builder $category) => $category->whereRaw(...$match('name')));
        });
    }

    /** @param Builder<Item> $query */
    private function applySort(Builder $query, string $sort): void
    {
        match ($sort) {
            'price_asc' => $query->orderBy('price_per_day')->orderBy('name'),
            'price_desc' => $query->orderByDesc('price_per_day')->orderBy('name'),
            'rating' => $query->orderByRaw('rating IS NULL')->orderByDesc('rating')->orderByDesc('completed_rentals'),
            'name' => $query->orderBy('name'),
            'newest' => $query->orderByDesc('created_at')->orderByDesc('id'),
            // Rekomendasi: yang masih ada unit dulu, lalu rating dan jumlah sewa terbanyak.
            default => $query
                ->orderByRaw('CASE WHEN units_available > 0 THEN 0 ELSE 1 END')
                ->orderByRaw('rating IS NULL')
                ->orderByDesc('rating')
                ->orderByDesc('completed_rentals')
                ->orderBy('id'),
        };
    }
}
