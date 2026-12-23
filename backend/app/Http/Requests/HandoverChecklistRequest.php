<?php

namespace App\Http\Requests;

use App\Models\Handover;
use App\Models\HandoverChecklist;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Checklist kondisi barang (dikirim sebagai multipart/form-data):
 *   entries[0][component_id]=esp32, entries[0][condition]=BAIK, entries[0][note]=...
 *   general_note=..., photos[]=<file>
 */
class HandoverChecklistRequest extends FormRequest
{
    public const MAX_PHOTOS = 5;

    public const MAX_PHOTO_KB = 5120;

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'entries' => ['required', 'array', 'min:1'],
            'entries.*.component_id' => ['required', 'string', 'distinct'],
            'entries.*.condition' => ['required', Rule::in(HandoverChecklist::CONDITIONS)],
            'entries.*.note' => ['nullable', 'string', 'max:255'],
            'general_note' => ['nullable', 'string', 'max:1000'],
            'photos' => ['required', 'array', 'min:1', 'max:'.self::MAX_PHOTOS],
            'photos.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:'.self::MAX_PHOTO_KB],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                /** @var Handover|null $handover */
                $handover = $this->route('handover');
                if ($handover === null || $validator->errors()->isNotEmpty()) {
                    return;
                }

                $sent = collect($this->input('entries', []))->pluck('component_id')->map(fn ($id) => (string) $id);
                $expected = collect($handover->componentIds());

                if ($sent->sort()->values()->all() !== $expected->sort()->values()->all()) {
                    $validator->errors()->add('entries', 'Checklist harus mencakup semua kelengkapan: '.collect($handover->components)->pluck('name')->implode(', ').'.');
                }

                foreach ($this->input('entries', []) as $index => $entry) {
                    if (($entry['condition'] ?? 'BAIK') !== 'BAIK' && trim((string) ($entry['note'] ?? '')) === '') {
                        $validator->errors()->add("entries.{$index}.note", 'Tulis catatan untuk barang yang rusak atau hilang.');
                    }
                }
            },
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'entries.required' => 'Checklist kondisi barang wajib diisi.',
            'entries.*.condition.in' => 'Kondisi harus BAIK, RUSAK, atau HILANG.',
            'photos.required' => 'Unggah minimal 1 foto kondisi barang.',
            'photos.max' => 'Maksimal '.self::MAX_PHOTOS.' foto.',
            'photos.*.image' => 'File harus berupa gambar.',
            'photos.*.mimes' => 'Foto harus berformat JPG, PNG, atau WEBP.',
            'photos.*.max' => 'Ukuran foto maksimal 5 MB.',
        ];
    }

    /** @return list<array{component_id: string, condition: string, note?: string|null}> */
    public function entries(): array
    {
        return array_values($this->validated('entries'));
    }

    /** @return list<UploadedFile> */
    public function photos(): array
    {
        return array_values($this->file('photos', []));
    }
}
