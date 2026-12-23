<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** Parameter pencarian katalog: GET /api/catalog/items */
class CatalogSearchRequest extends FormRequest
{
    public const SORTS = ['recommended', 'price_asc', 'price_desc', 'rating', 'name', 'newest'];

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'category' => ['nullable', 'string', Rule::exists('categories', 'slug')],
            'location' => ['nullable', 'string', 'max:255'],
            'min_price' => ['nullable', 'integer', 'min:0'],
            'max_price' => ['nullable', 'integer', 'min:0', Rule::when($this->filled('min_price'), 'gte:min_price')],
            'start_date' => ['nullable', 'required_with:end_date', 'date_format:Y-m-d', 'after_or_equal:today'],
            'end_date' => ['nullable', 'required_with:start_date', 'date_format:Y-m-d', 'after_or_equal:start_date'],
            'available' => ['nullable', 'boolean'],
            'sort' => ['nullable', Rule::in(self::SORTS)],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:48'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'category.exists' => 'Kategori tidak ditemukan.',
            'max_price.gte' => 'Harga maksimum tidak boleh lebih kecil dari harga minimum.',
            'start_date.after_or_equal' => 'Tanggal mulai tidak boleh sebelum hari ini.',
            'end_date.after_or_equal' => 'Tanggal selesai tidak boleh sebelum tanggal mulai.',
            'sort.in' => 'Urutan harus salah satu dari: '.implode(', ', self::SORTS).'.',
        ];
    }
}
