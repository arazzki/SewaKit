<?php

namespace App\Models;

use App\Enums\RentalStatus;
use Database\Factories\RentalFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * Jangan mengubah status langsung; pakai App\Services\RentalTransition
 * supaya barisnya terkunci dan event RentalStatusChanged terkirim.
 */
class Rental extends Model
{
    /** @use HasFactory<RentalFactory> */
    use HasFactory;

    public const RENTER = 'RENTER';

    public const OWNER = 'OWNER';

    public const SYSTEM = 'SYSTEM';

    /** Berlaku untuk titik COD barang, pengajuan, dan usulan. */
    public const COD_LOCATION_RULES = ['string', 'min:5', 'max:150'];

    public const COD_LOCATION_MESSAGES = [
        'cod_location.required' => 'Lokasi COD wajib diisi.',
        'cod_location.min' => 'Lokasi COD minimal 5 karakter.',
        'cod_location.max' => 'Lokasi COD maksimal 150 karakter.',
    ];

    public const NO_COD_PROPOSAL = [
        'cod_proposed_by' => null,
        'cod_proposed_location' => null,
        'cod_proposed_at' => null,
        'cod_proposal_note' => null,
    ];

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'status' => RentalStatus::class,
            'start_date' => 'date',
            'end_date' => 'date',
            'cod_at' => 'immutable_datetime',
            'cod_proposed_at' => 'immutable_datetime',
            'hold_expires_at' => 'immutable_datetime',
            'payment_expires_at' => 'immutable_datetime',
            'paid_at' => 'immutable_datetime',
            'cancelled_at' => 'immutable_datetime',
            'no_show_deadline_at' => 'immutable_datetime',
            'no_show_disputed_at' => 'immutable_datetime',
        ];
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    public function renter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'renter_id');
    }

    /** Serah terima fitur 6, ada sejak sewa lunas. */
    public function handover(): HasOne
    {
        return $this->hasOne(Handover::class);
    }

    /** Denda sewa tanpa deposit yang harus dibayar penyewa. */
    public function fineBill(): HasOne
    {
        return $this->hasOne(FineBill::class);
    }

    /** Peran pengguna di sewa ini. Pastikan dulu ia memang salah satu pihak. */
    public function partyOf(User $user): string
    {
        return $user->id === $this->renter_id ? self::RENTER : self::OWNER;
    }

    /** Setelah jam COD atau pengecekan barang, janji dikunci supaya laporan tidak hadir tidak bisa dihindari. */
    public function canChangeCod(): bool
    {
        return $this->status === RentalStatus::SIAP_COD
            && $this->cod_at > now()
            && $this->handover?->pickupChecklist === null;
    }

    public function isPayable(): bool
    {
        return $this->status === RentalStatus::DISETUJUI_MENUNGGU_BAYAR && $this->payment_expires_at > now();
    }

    /** Sewa yang belum berakhir, termasuk yang masih menunggu tanggapan atau pembayaran. */
    public function scopeOngoing(Builder $query): void
    {
        $query->whereNotIn('status', [RentalStatus::DITOLAK, RentalStatus::SELESAI, ...RentalStatus::CANCELLED]);
    }

    /** Sewa yang masih menahan jadwal. Batas waktu dicek di sini supaya tidak bergantung pada scheduler. */
    public function scopeBlocking(Builder $query): void
    {
        $query->where(fn (Builder $q) => $q
            ->whereIn('status', [
                RentalStatus::SIAP_COD,
                RentalStatus::LAPORAN_NO_SHOW,
                RentalStatus::DISEWA,
                RentalStatus::MENUNGGU_KONFIRMASI_PENGEMBALIAN,
                RentalStatus::SENGKETA,
            ])
            ->orWhere(fn (Builder $q) => $q
                ->where('status', RentalStatus::MENUNGGU_PERSETUJUAN)
                ->where('hold_expires_at', '>', now()))
            ->orWhere(fn (Builder $q) => $q
                ->where('status', RentalStatus::DISETUJUI_MENUNGGU_BAYAR)
                ->where('payment_expires_at', '>', now())));
    }

    /** Tanggal awal dan akhir sama-sama terhitung sebagai hari sewa. */
    public function scopeOverlapping(Builder $query, string $start, string $end): void
    {
        $query->whereDate('start_date', '<=', $end)
            ->whereDate('end_date', '>=', $start);
    }
}
