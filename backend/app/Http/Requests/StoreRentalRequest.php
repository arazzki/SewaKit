<?php

namespace App\Http\Requests;

use App\Models\Item;
use App\Models\Rental;
use App\Services\DepositPolicy;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Access\Response;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreRentalRequest extends FormRequest
{
    /** Tanggal dan jam dari klien selalu waktu kampus. */
    public const TIMEZONE = 'Asia/Jakarta';

    /** Sama dengan batas di halaman barang dan form pengajuan. */
    public const MAX_DAYS = 14;

    private ?Item $item = null;

    public function authorize(): Response
    {
        return $this->user()->isCampusVerified()
            ? Response::allow()
            : Response::deny('Verifikasi email kampus dulu sebelum mengajukan sewa.');
    }

    public function rules(): array
    {
        $today = CarbonImmutable::today(self::TIMEZONE)->toDateString();

        return [
            // Slug, sama dengan id barang di API katalog.
            'item' => ['required', 'string', 'max:255'],
            'start_date' => ['required', 'date_format:Y-m-d', "after_or_equal:{$today}"],
            'end_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:start_date'],
            'cod_time' => ['required', 'date_format:H:i'],
            'cod_location' => ['required', ...Rental::COD_LOCATION_RULES],
            'purpose_note' => ['required', 'string', 'max:1000'],
            // Batas denda yang dibaca dan dicentang penyewa. Hanya perlu untuk sewa tanpa deposit.
            'agreed_fine_limit' => ['nullable', 'integer'],
        ];
    }

    /** @return list<callable> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $this->item = Item::active()->firstWhere('slug', $this->input('item'));

            if ($this->item === null) {
                $validator->errors()->add('item', 'Barang tidak ditemukan.');
            } elseif ($this->item->owner_id === $this->user()->id) {
                $validator->errors()->add('item', 'Anda tidak bisa menyewa barang sendiri.');
            } elseif ($this->item->units_available < 1) {
                $validator->errors()->add('item', 'Stok barang sedang habis.');
            }

            $days = CarbonImmutable::parse($this->input('start_date'))->diffInDays(CarbonImmutable::parse($this->input('end_date'))) + 1;
            if ($days > self::MAX_DAYS) {
                $validator->errors()->add('end_date', 'Lama sewa maksimal '.self::MAX_DAYS.' hari.');
            }

            if ($this->item !== null) {
                $this->checkAgreement($validator, $this->item);
            }

            if ($this->codAt()->isPast()) {
                $validator->errors()->add('cod_time', 'Waktu COD sudah lewat.');
            }
        }];
    }

    public function messages(): array
    {
        return [
            'item.required' => 'Pilih barang terlebih dahulu.',
            'start_date.required' => 'Tanggal mulai wajib diisi.',
            'start_date.after_or_equal' => 'Tanggal mulai tidak boleh sebelum hari ini.',
            'end_date.required' => 'Tanggal pengembalian wajib diisi.',
            'end_date.after_or_equal' => 'Tanggal pengembalian harus sama atau setelah tanggal mulai sewa.',
            'cod_time.required' => 'Waktu COD wajib diisi.',
            'cod_time.date_format' => 'Waktu COD harus berformat JJ:MM.',
            ...Rental::COD_LOCATION_MESSAGES,
            'purpose_note.required' => 'Mohon isi catatan keperluan pemakaian alat terlebih dahulu.',
            'purpose_note.max' => 'Catatan keperluan maksimal 1000 karakter.',
        ];
    }

    private function checkAgreement(Validator $validator, Item $item): void
    {
        $limit = app(DepositPolicy::class)->fineLimit($item->deposit, $item->item_value);
        if ($item->deposit > 0 || $limit === 0) {
            return;
        }

        $agreed = $this->input('agreed_fine_limit');
        if ($agreed === null) {
            $validator->errors()->add('agreed_fine_limit', 'Setujui dulu batas dendanya.');
        } elseif ((int) $agreed !== $limit) {
            $rupiah = number_format($limit, 0, ',', '.');
            $validator->errors()->add('agreed_fine_limit', "Batas denda barang ini baru saja berubah menjadi Rp{$rupiah}. Muat ulang halaman, lalu setujui lagi.");
        }
    }

    public function item(): Item
    {
        return $this->item;
    }

    public function codAt(): CarbonImmutable
    {
        return CarbonImmutable::parse("{$this->input('start_date')} {$this->input('cod_time')}", self::TIMEZONE);
    }
}
