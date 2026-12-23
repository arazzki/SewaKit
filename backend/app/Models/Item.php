<?php

namespace App\Models;

use Database\Factories\ItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'slug', 'sku', 'owner_id', 'category_id', 'name', 'description',
    'price_per_day', 'deposit', 'cod_location', 'condition', 'units_available',
    'image_url', 'specs', 'rating', 'completed_rentals', 'is_active',
])]
class Item extends Model
{
    /** @use HasFactory<ItemFactory> */
    use HasFactory;

    public const CONDITIONS = ['Baru', 'Sangat baik', 'Baik'];

    protected function casts(): array
    {
        return [
            'price_per_day' => 'integer',
            'deposit' => 'integer',
            'units_available' => 'integer',
            'completed_rentals' => 'integer',
            'rating' => 'float',
            'specs' => 'array',
            'is_active' => 'boolean',
        ];
    }

    /** URL detail memakai slug, sama seperti id di frontend (/catalog/{slug}). */
    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    /** @return BelongsTo<User, $this> */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    /** @return BelongsTo<Category, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /** @param Builder<Item> $query */
    public function scopeActive(Builder $query): void
    {
        $query->where('is_active', true);
    }
}
