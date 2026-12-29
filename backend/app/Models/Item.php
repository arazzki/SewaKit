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
    'price_per_day', 'deposit', 'item_value', 'cod_location', 'condition', 'units_available',
    'image_url', 'photo_path', 'specs', 'rating', 'completed_rentals', 'is_active',
])]
class Item extends Model
{
    /** @use HasFactory<ItemFactory> */
    use HasFactory;

    public const PHOTO_DISK = 'local';

    public const CONDITIONS = ['Baru', 'Sangat baik', 'Baik'];

    protected function casts(): array
    {
        return [
            'price_per_day' => 'integer',
            'deposit' => 'integer',
            'item_value' => 'integer',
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

    /** Foto unggahan pemilik, atau tautan gambar barang contoh. */
    public function photoUrl(): ?string
    {
        return $this->photo_path !== null
            ? route('catalog.photos.show', basename($this->photo_path))
            : $this->image_url;
    }

    /**
     * Barang yang tampil dan bisa disewa. Barang milik akun yang diblokir tidak ikut.
     *
     * @param  Builder<Item>  $query
     */
    public function scopeActive(Builder $query): void
    {
        $query->where('is_active', true)
            ->whereDoesntHave('owner', fn (Builder $owner) => $owner->whereNotNull('blocked_at'));
    }

    /** Sama dengan scopeActive, untuk barang yang sudah diambil. */
    public function isListed(): bool
    {
        return $this->is_active && ! $this->owner?->isBlocked();
    }
}
