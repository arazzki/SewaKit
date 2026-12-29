<?php

namespace App\Http\Resources;

use App\Models\Item;
use Illuminate\Http\Request;

/**
 * Barang seperti di katalog, ditambah status yang hanya perlu dilihat pemiliknya.
 *
 * @mixin Item
 */
class OwnerItemResource extends ItemResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            ...parent::toArray($request),
            'itemValue' => $this->item_value,
            'categoryId' => $this->category_id,
            'isActive' => $this->is_active,
        ];
    }
}
