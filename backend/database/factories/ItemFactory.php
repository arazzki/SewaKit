<?php

namespace Database\Factories;

use App\Models\Category;
use App\Models\Item;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<Item> */
class ItemFactory extends Factory
{
    public function definition(): array
    {
        $name = fake()->unique()->words(3, true);

        return [
            'slug' => Str::slug($name),
            'sku' => strtoupper(fake()->unique()->bothify('TST-???-###')),
            'owner_id' => User::factory(),
            'category_id' => Category::factory(),
            'name' => Str::title($name),
            'description' => fake()->sentence(12),
            'price_per_day' => fake()->numberBetween(5, 80) * 1000,
            'deposit' => fake()->numberBetween(5, 50) * 10000,
            'cod_location' => 'Lobi Gedung TULT (Telkom University Landmark Tower)',
            'condition' => 'Baik',
            'units_available' => 1,
            'image_url' => null,
            'specs' => [['label' => 'Kelengkapan', 'value' => 'Unit utama']],
            'rating' => null,
            'completed_rentals' => 0,
            'is_active' => true,
        ];
    }

    public function inactive(): static
    {
        return $this->state(fn () => ['is_active' => false]);
    }
}
