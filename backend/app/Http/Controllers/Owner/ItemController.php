<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\Item;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ItemController extends Controller
{
    // GET /api/owner/items
    public function index(Request $request): JsonResponse
    {
        $items = Item::with('category')
            ->where('owner_id', $request->user()->id)
            ->latest()
            ->get();

        return response()->json(['data' => $items]);
    }

    // POST /api/owner/items
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'category_id'     => ['required', 'exists:categories,id'],
            'name'            => ['required', 'string', 'max:255'],
            'description'     => ['required', 'string'],
            'price_per_day'   => ['required', 'integer', 'min:0'],
            'deposit'         => ['required', 'integer', 'min:0'],
            'cod_location'    => ['required', 'string', 'max:255'],
            'condition'       => ['required', 'string', Rule::in(Item::CONDITIONS)],
            'units_available' => ['sometimes', 'integer', 'min:0'],
            'image_url'       => ['nullable', 'url', 'max:2048'],
            'specs'           => ['nullable', 'array'],
            'is_active'       => ['sometimes', 'boolean'],
        ]);

        $validated['owner_id'] = $request->user()->id;
        $validated['slug'] = Str::slug($validated['name']) . '-' . Str::lower(Str::random(6));
        $validated['sku'] = 'SWK-' . strtoupper(Str::random(8));

        $item = Item::create($validated);

        return response()->json([
            'message' => 'Barang berhasil ditambahkan.',
            'data'    => $item->load('category'),
        ], 201);
    }

    // GET /api/owner/items/{item} (via slug)
    public function show(Request $request, Item $item): JsonResponse
    {
        if ($item->owner_id !== $request->user()->id) {
            return response()->json(['message' => 'Anda tidak memiliki akses ke barang ini.'], 403);
        }

        return response()->json(['data' => $item->load('category')]);
    }

    // PUT/PATCH /api/owner/items/{item} (via slug)
    public function update(Request $request, Item $item): JsonResponse
    {
        if ($item->owner_id !== $request->user()->id) {
            return response()->json(['message' => 'Anda tidak memiliki akses ke barang ini.'], 403);
        }

        $validated = $request->validate([
            'category_id'     => ['sometimes', 'exists:categories,id'],
            'name'            => ['sometimes', 'string', 'max:255'],
            'description'     => ['sometimes', 'string'],
            'price_per_day'   => ['sometimes', 'integer', 'min:0'],
            'deposit'         => ['sometimes', 'integer', 'min:0'],
            'cod_location'    => ['sometimes', 'string', 'max:255'],
            'condition'       => ['sometimes', 'string', Rule::in(Item::CONDITIONS)],
            'units_available' => ['sometimes', 'integer', 'min:0'],
            'image_url'       => ['nullable', 'url', 'max:2048'],
            'specs'           => ['nullable', 'array'],
            'is_active'       => ['sometimes', 'boolean'],
        ]);

        if (isset($validated['name'])) {
            $validated['slug'] = Str::slug($validated['name']) . '-' . Str::lower(Str::random(6));
        }

        $item->update($validated);

        return response()->json([
            'message' => 'Barang berhasil diperbarui.',
            'data'    => $item->load('category'),
        ]);
    }

    // DELETE /api/owner/items/{item} (via slug)
    public function destroy(Request $request, Item $item): JsonResponse
    {
        if ($item->owner_id !== $request->user()->id) {
            return response()->json(['message' => 'Anda tidak memiliki akses ke barang ini.'], 403);
        }

        $item->delete();

        return response()->json(['message' => 'Barang berhasil dihapus.']);
    }
}