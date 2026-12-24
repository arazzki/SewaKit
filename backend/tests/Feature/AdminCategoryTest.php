<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Item;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminCategoryTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsAdmin(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
    }

    public function test_only_admin_can_manage_categories(): void
    {
        $category = Category::factory()->create();

        $this->postJson('/api/admin/categories', ['name' => 'Alat Musik'])->assertUnauthorized();

        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/admin/categories', ['name' => 'Alat Musik'])->assertForbidden();
        $this->putJson("/api/admin/categories/{$category->slug}", ['name' => 'Baru'])->assertForbidden();
        $this->deleteJson("/api/admin/categories/{$category->slug}")->assertForbidden();
    }

    public function test_list_counts_all_items_including_inactive(): void
    {
        $category = Category::factory()->create();
        Item::factory()->for($category)->create(['is_active' => true]);
        Item::factory()->for($category)->create(['is_active' => false]);

        $this->getJson('/api/categories')->assertOk()->assertJsonPath('categories.0.items_count', 2);
    }

    public function test_admin_adds_renames_and_deletes_category(): void
    {
        $this->actingAsAdmin();

        $this->postJson('/api/admin/categories', ['name' => 'Alat Musik'])
            ->assertCreated()
            ->assertJsonPath('category.slug', 'alat-musik')
            ->assertJsonPath('category.items_count', 0);
        $this->putJson('/api/admin/categories/alat-musik', ['name' => 'Alat Band'])
            ->assertOk()
            ->assertJsonPath('category.name', 'Alat Band')
            // Slug dipakai di tautan menu dan katalog, jadi tidak ikut berubah.
            ->assertJsonPath('category.slug', 'alat-musik')
            ->assertJsonPath('category.items_count', 0);
        $this->deleteJson('/api/admin/categories/alat-musik')->assertOk();

        $this->assertDatabaseCount('categories', 0);
    }

    public function test_similar_names_are_rejected(): void
    {
        $this->actingAsAdmin();
        Category::factory()->create(['name' => 'Alat & Musik', 'slug' => 'alat-musik']);
        Category::factory()->create(['name' => 'Kamera', 'slug' => 'kamera']);

        $this->postJson('/api/admin/categories', ['name' => 'alat musik'])
            ->assertUnprocessable()->assertJsonValidationErrors('name');
        $this->putJson('/api/admin/categories/kamera', ['name' => 'Alat Musik'])
            ->assertUnprocessable()->assertJsonValidationErrors('name');
        $this->postJson('/api/admin/categories', ['name' => '!!!'])
            ->assertUnprocessable()->assertJsonValidationErrors('name');

        // Mengubah huruf besar/kecil nama sendiri tetap boleh.
        $this->putJson('/api/admin/categories/kamera', ['name' => 'KAMERA'])->assertOk();
    }

    public function test_slug_of_a_renamed_category_is_not_reused(): void
    {
        $this->actingAsAdmin();
        Category::factory()->create(['name' => 'Alat Band', 'slug' => 'alat-musik']);

        $this->postJson('/api/admin/categories', ['name' => 'Alat Musik'])
            ->assertCreated()->assertJsonPath('category.slug', 'alat-musik-2');
    }

    public function test_category_with_items_cannot_be_deleted(): void
    {
        $this->actingAsAdmin();
        $category = Category::factory()->create();
        Item::factory()->for($category)->create();

        $this->deleteJson("/api/admin/categories/{$category->slug}")
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Kategori masih dipakai 1 barang, jadi belum bisa dihapus.');

        $this->assertModelExists($category);
    }
}
