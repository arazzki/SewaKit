<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;
use Laravel\Sanctum\HasApiTokens;

#[Fillable(['name', 'nim', 'prodi', 'email', 'phone', 'password', 'role'])]
#[Hidden(['password', 'remember_token', 'blocked_at', 'blocked_reason', 'blocked_by_id'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'blocked_at' => 'datetime',
            'campus_verified_at' => 'datetime',
        ];
    }

    public function isCampusVerified(): bool
    {
        return $this->campus_verified_at !== null;
    }

    public function isBlocked(): bool
    {
        return $this->blocked_at !== null;
    }

    /** Cari akun dari email atau NIM yang diketik pengguna. */
    public static function findByLogin(string $login): ?self
    {
        $login = trim($login);

        return self::whereRaw('LOWER(email) = ?', [Str::lower($login)])
            ->orWhere('nim', $login)
            // Akun lama bisa kembar beda huruf besar; yang diketik persis sama didahulukan.
            ->orderByRaw('CASE WHEN email = ? THEN 0 ELSE 1 END', [$login])
            ->first();
    }

    /**
     * Barang yang disewakan pengguna ini.
     *
     * @return HasMany<Item, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(Item::class, 'owner_id');
    }

    /** @return HasMany<Rental, $this> */
    public function ongoingRentalsAsOwner(): HasMany
    {
        return $this->hasMany(Rental::class, 'owner_id')->ongoing();
    }

    /** @return HasMany<Rental, $this> */
    public function ongoingRentalsAsRenter(): HasMany
    {
        return $this->hasMany(Rental::class, 'renter_id')->ongoing();
    }

    /** @return HasManyThrough<FineBill, Rental, $this> */
    public function unpaidFineBills(): HasManyThrough
    {
        return $this->hasManyThrough(FineBill::class, Rental::class, 'renter_id')->unpaid();
    }

    /** @return HasMany<Review, $this> */
    public function reviewsReceived(): HasMany
    {
        return $this->hasMany(Review::class, 'reviewee_id');
    }

    /**
     * Ikut mengambil reputasi, supaya daftar tidak menghitungnya satu per satu.
     *
     * @param  Builder<User>  $query
     */
    public function scopeWithReputation(Builder $query): void
    {
        $query->withCount('reviewsReceived')->withAvg('reviewsReceived', 'rating');
    }

    /** @return array{average: float, total: int} Semua ulasan yang diterima, sebagai pemilik maupun penyewa. */
    public function reputation(): array
    {
        if (! array_key_exists('reviews_received_count', $this->attributes)) {
            $this->loadCount('reviewsReceived')->loadAvg('reviewsReceived', 'rating');
        }

        return [
            'average' => round((float) $this->reviews_received_avg_rating, 1),
            'total' => (int) $this->reviews_received_count,
        ];
    }

    /** @return HasOne<Wallet, $this> */
    public function wallet(): HasOne
    {
        return $this->hasOne(Wallet::class, 'owner_id');
    }
}
