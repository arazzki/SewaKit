<?php

namespace App\Models;

use App\Enums\HandoverStatus;
use App\Enums\RentalStatus;
use Database\Factories\HandoverFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable([
    'rental_id', 'item_id', 'item_name', 'owner_id', 'renter_id', 'start_date', 'end_date',
    'cod_location', 'cod_time', 'deposit_amount', 'fine_limit', 'components', 'code', 'status',
    'late_days', 'dispute_reason', 'picked_up_at', 'returned_at', 'completed_at', 'disputed_at',
    'return_claimed_at', 'return_claim_denied_at',
    'late_fine', 'damage_fine', 'fine_amount', 'resolution_note', 'resolved_by_id',
])]
#[Hidden(['code'])]
class Handover extends Model
{
    /** @use HasFactory<HandoverFactory> */
    use HasFactory;

    public const ROLE_RENTER = 'PENYEWA';

    public const ROLE_OWNER = 'PEMILIK';

    protected function casts(): array
    {
        return [
            'status' => HandoverStatus::class,
            'components' => 'array',
            'start_date' => 'immutable_date',
            'end_date' => 'immutable_date',
            'deposit_amount' => 'integer',
            'fine_limit' => 'integer',
            'late_days' => 'integer',
            'late_fine' => 'integer',
            'damage_fine' => 'integer',
            'fine_amount' => 'integer',
            'picked_up_at' => 'immutable_datetime',
            'returned_at' => 'immutable_datetime',
            'completed_at' => 'immutable_datetime',
            'disputed_at' => 'immutable_datetime',
            'return_claimed_at' => 'immutable_datetime',
            'return_claim_denied_at' => 'immutable_datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    /** @return BelongsTo<User, $this> */
    public function renter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'renter_id');
    }

    /** @return BelongsTo<Rental, $this> */
    public function rental(): BelongsTo
    {
        return $this->belongsTo(Rental::class);
    }

    /** @return BelongsTo<Item, $this> */
    public function item(): BelongsTo
    {
        return $this->belongsTo(Item::class);
    }

    /** @return HasMany<HandoverChecklist, $this> */
    public function checklists(): HasMany
    {
        return $this->hasMany(HandoverChecklist::class);
    }

    /** @return HasOne<HandoverChecklist, $this> */
    public function pickupChecklist(): HasOne
    {
        return $this->hasOne(HandoverChecklist::class)->where('stage', HandoverChecklist::STAGE_PICKUP);
    }

    /** @return HasOne<HandoverChecklist, $this> */
    public function returnChecklist(): HasOne
    {
        return $this->hasOne(HandoverChecklist::class)->where('stage', HandoverChecklist::STAGE_RETURN);
    }

    /** Peran pengguna pada serah terima ini, atau null jika bukan pihak yang terlibat. */
    public function roleOf(?User $user): ?string
    {
        return match ($user?->id) {
            null => null,
            $this->renter_id => self::ROLE_RENTER,
            $this->owner_id => self::ROLE_OWNER,
            default => null,
        };
    }

    /** Penyewa sudah mencatat pengembalian dan pemilik belum menyangkalnya. */
    public function hasActiveReturnClaim(): bool
    {
        return $this->return_claimed_at !== null
            && ($this->return_claim_denied_at === null || $this->return_claim_denied_at < $this->return_claimed_at);
    }

    /** Pemilik menyangkal catatan pengembalian terakhir, jadi penyewa bisa meminta bantuan Admin. */
    public function isReturnDenied(): bool
    {
        return $this->status === HandoverStatus::Disewa
            && $this->return_claim_denied_at !== null
            && ! $this->hasActiveReturnClaim();
    }

    /** Denda akhir, atau hitungan sistem kalau belum disepakati. Null sebelum barang dikembalikan atau diperiksa Admin. */
    public function fine(): ?int
    {
        if ($this->returned_at === null && $this->disputed_at === null) {
            return null;
        }

        return $this->fine_amount ?? min($this->fine_limit, (int) $this->late_fine + (int) $this->damage_fine);
    }

    /** Bagian denda yang tidak tertutup deposit, jadi harus ditagih ke penyewa. */
    public function unsecuredFine(): int
    {
        return max(0, (int) $this->fine() - $this->deposit_amount);
    }

    /** Sisa deposit setelah denda. Tidak pernah minus, karena denda sewa tanpa deposit ditagih terpisah. */
    public function depositRefund(): ?int
    {
        $fine = $this->fine();

        return $fine === null ? null : max(0, $this->deposit_amount - $fine);
    }

    /** @return list<string> */
    public function componentIds(): array
    {
        return array_values(array_map(fn (array $c) => (string) $c['id'], $this->components ?? []));
    }

    /**
     * Serah terima milik pengguna. Yang sewanya batal atau sedang dilaporkan tidak hadir tidak ikut,
     * karena tidak ada yang bisa dikerjakan di sini.
     *
     * @param  Builder<Handover>  $query
     */
    public function scopeInvolving(Builder $query, User $user): void
    {
        $query->where(fn (Builder $q) => $q->where('renter_id', $user->id)->orWhere('owner_id', $user->id))
            ->whereDoesntHave('rental', fn (Builder $q) => $q->whereIn('status', [RentalStatus::LAPORAN_NO_SHOW, ...RentalStatus::CANCELLED]));
    }
}
