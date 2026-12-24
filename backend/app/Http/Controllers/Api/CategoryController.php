<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CategoryController extends Controller
{
    public function index()
    {
        return response()->json([
            'categories' => Category::withCount('items')->orderBy('name')->get(),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'description' => 'nullable|string|max:500',
        ]);
        $this->ensureNameIsFree($validated['name']);

        $category = Category::create([
            'name' => $validated['name'],
            'slug' => $this->newSlug($validated['name']),
            'description' => $validated['description'] ?? null,
        ]);

        return response()->json([
            'message' => 'Kategori berhasil ditambahkan',
            'category' => $category->loadCount('items'),
        ], 201);
    }

    public function show(Category $category)
    {
        return response()->json([
            'category' => $category,
        ]);
    }

    public function update(Request $request, Category $category)
    {
        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:100',
            'description' => 'nullable|string|max:500',
        ]);

        // Slug tidak ikut berubah karena dipakai di tautan menu, footer, dan katalog.
        if (isset($validated['name'])) {
            $this->ensureNameIsFree($validated['name'], $category);
        }

        $category->update($validated);

        return response()->json([
            'message' => 'Kategori berhasil diperbarui',
            'category' => $category->loadCount('items'),
        ]);
    }

    public function destroy(Category $category)
    {
        $itemCount = $category->items()->count();
        abort_if($itemCount > 0, 422, "Kategori masih dipakai {$itemCount} barang, jadi belum bisa dihapus.");

        $category->delete();

        return response()->json([
            'message' => 'Kategori berhasil dihapus',
        ]);
    }

    /** Nama yang hanya beda huruf besar atau tanda baca dianggap sama. */
    private function ensureNameIsFree(string $name, ?Category $except = null): void
    {
        $slug = Str::slug($name);
        $isTaken = Category::whereKeyNot($except?->id)->pluck('name')
            ->contains(fn (string $other) => Str::slug($other) === $slug);

        if ($slug === '' || $isTaken) {
            throw ValidationException::withMessages([
                'name' => [$isTaken ? 'Kategori dengan nama ini sudah ada.' : 'Nama kategori harus berisi huruf atau angka.'],
            ]);
        }
    }

    /** Slug bisa masih dipegang kategori yang sudah diganti namanya, jadi beri nomor. */
    private function newSlug(string $name): string
    {
        $base = $slug = Str::slug($name);
        for ($number = 2; Category::where('slug', $slug)->exists(); $number++) {
            $slug = "{$base}-{$number}";
        }

        return $slug;
    }
}