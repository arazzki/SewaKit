<?php

namespace App\Http\Resources;

use App\Models\Item;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Bentuk data barang untuk frontend. Nama field sama dengan tipe CatalogItem
 * di frontend/src/data/dummyItems.ts, jadi frontend tinggal mengganti sumber data.
 *
 * Email dan nomor HP pemilik sengaja tidak dikirim: kontak baru dibuka
 * setelah sewa dibayar (Fitur 7).
 *
 * @mixin Item
 */
class ItemResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->slug,
            // Nomor untuk ulasan; `id` di atas adalah slug.
            'itemId' => $this->resource->id,
            'sku' => $this->sku,
            'name' => $this->name,
            'category' => $this->category?->slug,
            'categoryName' => $this->category?->name,
            'pricePerDay' => $this->price_per_day,
            'deposit' => $this->deposit,
            // Hanya perlu diketahui penyewa kalau menjadi batas dendanya.
            'itemValue' => $this->deposit === 0 ? $this->item_value : null,
            'ownerId' => $this->owner_id,
            'ownerRating' => $this->owner?->reputation(),
            'ownerName' => $this->owner?->name,
            'ownerNim' => $this->owner?->nim,
            'ownerProdi' => $this->owner?->prodi,
            'completedRentals' => $this->completed_rentals,
            'codLocation' => $this->cod_location,
            'condition' => $this->condition,
            'unitsAvailable' => $this->units_available,
            'rating' => $this->rating,
            'imageUrl' => $this->photoUrl(),
            'description' => $this->description,
            'specs' => $this->specs ?? [],
        ];
    }
}
