<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Item;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Isi katalog dari database/data/catalog.json.
 *
 * File itu dibuat dari frontend/src/data/dummyItems.ts, jadi isi database sama
 * dengan yang tampil di frontend saat ini. Aman dijalankan berulang kali.
 */
class CatalogSeeder extends Seeder
{
    public function run(): void
    {
        $data = json_decode((string) file_get_contents(database_path('data/catalog.json')), true, flags: JSON_THROW_ON_ERROR);

        $categoryIds = [];
        foreach ($data['categories'] as $category) {
            $categoryIds[$category['slug']] = Category::updateOrCreate(
                ['slug' => $category['slug']],
                ['name' => $category['name']],
            )->id;
        }

        foreach ($data['items'] as $item) {
            $owner = User::firstOrCreate(
                ['nim' => $item['ownerNim']],
                [
                    'name' => $item['ownerName'],
                    'prodi' => $item['ownerProdi'],
                    'email' => $item['ownerNim'].'@student.telkomuniversity.ac.id',
                    'password' => Hash::make(Str::random(32)),
                ],
            );

            Item::updateOrCreate(
                ['slug' => $item['id']],
                [
                    'sku' => $item['sku'],
                    'owner_id' => $owner->id,
                    'category_id' => $categoryIds[$item['category']],
                    'name' => $item['name'],
                    'description' => $item['description'],
                    'price_per_day' => $item['pricePerDay'],
                    'deposit' => $item['deposit'],
                    'cod_location' => $item['codLocation'],
                    'condition' => $item['condition'],
                    'units_available' => $item['unitsAvailable'],
                    'image_url' => $item['imageUrl'] ?? null,
                    'specs' => $item['specs'] ?? [],
                    'rating' => $item['rating'],
                    'completed_rentals' => $item['completedRentals'],
                    'is_active' => true,
                ],
            );
        }
    }
}
