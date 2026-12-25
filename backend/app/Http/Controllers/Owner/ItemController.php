<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveItemRequest;
use App\Http\Resources\OwnerItemResource;
use App\Models\Item;
use App\Models\Rental;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

/** Fitur 3: pemilik mengelola barangnya sendiri. */
class ItemController extends Controller
{
    // GET /api/owner/items
    public function index(Request $request): AnonymousResourceCollection
    {
        return OwnerItemResource::collection(
            Item::with(['category', 'owner'])
                ->where('owner_id', $request->user()->id)
                ->latest()
                ->latest('id')
                ->get()
        );
    }

    // POST /api/owner/items
    public function store(SaveItemRequest $request): JsonResponse
    {
        $item = Item::create([
            ...$this->attributes($request),
            'owner_id' => $request->user()->id,
            'slug' => Str::slug($request->validated('name')).'-'.Str::lower(Str::random(6)),
            'sku' => 'SWK-'.strtoupper(Str::random(8)),
        ]);

        return $this->resource($item)
            ->additional(['message' => 'Barang berhasil ditambahkan.'])
            ->response()
            ->setStatusCode(201);
    }

    // GET /api/owner/items/{item} (via slug)
    public function show(Request $request, Item $item): OwnerItemResource
    {
        $this->ensureOwner($request, $item);

        return $this->resource($item);
    }

    // PUT/PATCH /api/owner/items/{item} (via slug)
    public function update(SaveItemRequest $request, Item $item): OwnerItemResource
    {
        $this->ensureOwner($request, $item);

        $oldPhoto = $item->photo_path;
        $item->update($this->attributes($request));
        if ($oldPhoto !== null && $oldPhoto !== $item->photo_path) {
            Storage::disk(Item::PHOTO_DISK)->delete($oldPhoto);
        }

        return $this->resource($item)->additional(['message' => 'Barang berhasil diperbarui.']);
    }

    // DELETE /api/owner/items/{item} (via slug)
    public function destroy(Request $request, Item $item): JsonResponse
    {
        $this->ensureOwner($request, $item);
        abort_if(
            Rental::ongoing()->where('item_id', $item->id)->exists(),
            409,
            'Barang masih punya sewa yang berjalan. Nonaktifkan dulu agar tidak tampil di katalog.',
        );

        $item->delete();
        if ($item->photo_path !== null) {
            Storage::disk(Item::PHOTO_DISK)->delete($item->photo_path);
        }

        return response()->json(['message' => 'Barang berhasil dihapus.']);
    }

    /** @return array<string, mixed> */
    private function attributes(SaveItemRequest $request): array
    {
        $attributes = $request->safe()->except('photo');

        if ($request->hasFile('photo')) {
            $attributes['photo_path'] = $request->file('photo')->store('items', Item::PHOTO_DISK)
                ?: throw new RuntimeException('Foto barang gagal disimpan.');
        }

        return $attributes;
    }

    private function resource(Item $item): OwnerItemResource
    {
        return new OwnerItemResource($item->refresh()->load(['category', 'owner']));
    }

    private function ensureOwner(Request $request, Item $item): void
    {
        abort_if($item->owner_id !== $request->user()->id, 403, 'Anda tidak memiliki akses ke barang ini.');
    }
}
