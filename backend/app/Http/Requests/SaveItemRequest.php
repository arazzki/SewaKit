<?php

namespace App\Http\Requests;

use App\Models\Item;
use App\Models\Rental;
use App\Services\DepositPolicy;
use Illuminate\Auth\Access\Response;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Arr;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/** Dipakai saat menambah barang (semua wajib) dan mengubahnya (hanya kolom yang dikirim). */
class SaveItemRequest extends FormRequest
{
    /** Dicek sebelum isinya, supaya pesan kesalahan tidak bercerita tentang barang orang lain. */
    public function authorize(): Response
    {
        $item = $this->item();

        return $item === null || $item->owner_id === $this->user()->id
            ? Response::allow()
            : Response::deny('Anda tidak memiliki akses ke barang ini.');
    }

    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        $required = $this->isMethod('post') ? ['required'] : ['sometimes', 'required'];

        return [
            'category_id' => [...$required, 'integer', 'exists:categories,id'],
            'name' => [...$required, 'string', 'max:150'],
            'description' => [...$required, 'string', 'max:5000'],
            'price_per_day' => [...$required, 'integer', 'min:1000', 'max:10000000'],
            'deposit' => [...$required, 'integer', 'min:0'],
            'item_value' => [$this->needsItemValue() ? 'required' : 'sometimes', 'required', 'integer', 'min:1000', 'max:100000000'],
            'cod_location' => [...$required, ...Rental::COD_LOCATION_RULES],
            'condition' => [...$required, 'string', Rule::in(Item::CONDITIONS)],
            'units_available' => ['sometimes', 'required', 'integer', 'min:0', 'max:999'],
            'specs' => ['sometimes', 'array', 'max:20'],
            'specs.*.label' => ['required', 'string', 'max:100'],
            'specs.*.value' => ['required', 'string', 'max:255'],
            'is_active' => ['sometimes', 'required', 'boolean'],
            'photo' => ['sometimes', 'required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ];
    }

    /** @return list<callable> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->hasAny(['deposit', 'item_value'])) {
                return;
            }

            $itemValue = $this->input('item_value', $this->item()?->item_value);
            // Barang lama yang hanya dinyalakan atau dimatikan.
            if ($itemValue === null) {
                return;
            }

            $policy = app(DepositPolicy::class);
            $max = $policy->maxDeposit((int) $itemValue);
            if ((int) $this->input('deposit', $this->item()?->deposit) > $max) {
                $rupiah = number_format($max, 0, ',', '.');
                $validator->errors()->add('deposit', "Deposit maksimal Rp{$rupiah}, yaitu {$policy->percent((int) $itemValue)}% dari nilai barang.");
            }
        }];
    }

    /** Barang lama boleh dinyalakan atau dimatikan tanpa mengisi nilainya. */
    private function needsItemValue(): bool
    {
        return $this->item()?->item_value === null && $this->except(['is_active', '_method']) !== [];
    }

    private function item(): ?Item
    {
        $item = $this->route('item');

        return $item instanceof Item ? $item : null;
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'required' => 'Kolom :attribute wajib diisi.',
            'integer' => 'Kolom :attribute harus berupa angka bulat.',
            'category_id.exists' => 'Kategori tidak ditemukan.',
            'name.max' => 'Nama barang maksimal 150 karakter.',
            'price_per_day.min' => 'Harga sewa minimal Rp1.000 per hari.',
            'price_per_day.max' => 'Harga sewa maksimal Rp10.000.000 per hari.',
            'deposit.min' => 'Deposit tidak boleh negatif.',
            'item_value.min' => 'Nilai barang minimal Rp1.000.',
            'item_value.max' => 'Nilai barang maksimal Rp100.000.000.',
            'units_available.min' => 'Jumlah unit tidak boleh negatif.',
            'units_available.max' => 'Jumlah unit maksimal 999.',
            ...Arr::except(Rental::COD_LOCATION_MESSAGES, 'cod_location.required'),
            'condition.in' => 'Pilih kondisi barang yang tersedia.',
            'photo.mimes' => 'Foto harus berupa JPG, PNG, atau WebP.',
            'photo.max' => 'Ukuran foto maksimal 2 MB.',
            'photo.uploaded' => 'Foto gagal diunggah. Ukuran maksimal 2 MB.',
        ];
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return [
            'category_id' => 'kategori',
            'name' => 'nama barang',
            'description' => 'deskripsi',
            'price_per_day' => 'harga sewa',
            'item_value' => 'nilai barang',
            'cod_location' => 'titik COD',
            'condition' => 'kondisi',
            'units_available' => 'jumlah unit',
            'photo' => 'foto',
        ];
    }
}
