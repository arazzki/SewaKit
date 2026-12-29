<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Models\Category;
use App\Models\Item;
use App\Models\Rental;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** Fitur 3: pemilik mengelola barangnya. */
class OwnerItemTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake(Item::PHOTO_DISK);
        $this->owner = User::factory()->create();
    }

    /** @param array<string, mixed> $overrides */
    private function payload(array $overrides = []): array
    {
        return [
            'category_id' => Category::factory()->create()->id,
            'name' => 'Logic Analyzer 8 Channel',
            'description' => 'Lengkap dengan klip uji.',
            'price_per_day' => 20_000,
            'deposit' => 100_000,
            'item_value' => 500_000,
            'cod_location' => 'Student Center',
            'condition' => 'Baik',
            'units_available' => 2,
            ...$overrides,
        ];
    }

    private function photo(string $name = 'alat.jpg', string $mime = 'image/jpeg', int $kilobytes = 200): UploadedFile
    {
        return UploadedFile::fake()->create($name, $kilobytes, $mime);
    }

    private function ownItem(array $attributes = []): Item
    {
        return Item::factory()->create(['owner_id' => $this->owner->id, ...$attributes]);
    }

    public function test_guest_cannot_manage_items(): void
    {
        $this->getJson('/api/owner/items')->assertUnauthorized();
        $this->postJson('/api/owner/items', $this->payload())->assertUnauthorized();
    }

    public function test_owner_adds_item_and_it_appears_in_catalog(): void
    {
        $slug = $this->actingAs($this->owner)->postJson('/api/owner/items', $this->payload())
            ->assertCreated()
            ->assertJsonPath('data.name', 'Logic Analyzer 8 Channel')
            ->assertJsonPath('data.pricePerDay', 20_000)
            ->assertJsonPath('data.unitsAvailable', 2)
            ->assertJsonPath('data.isActive', true)
            ->json('data.id');

        $this->assertStringStartsWith('logic-analyzer-8-channel-', $slug);
        $this->getJson("/api/catalog/items/{$slug}")->assertOk()->assertJsonPath('data.deposit', 100_000);
    }

    public function test_list_only_contains_own_items_including_inactive(): void
    {
        $this->ownItem(['is_active' => false]);
        Item::factory()->create();

        $this->actingAs($this->owner)->getJson('/api/owner/items')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.isActive', false);
    }

    public function test_input_is_validated(): void
    {
        $this->actingAs($this->owner);

        foreach ([
            'category_id' => 999,
            'name' => '',
            'price_per_day' => 0,
            'deposit' => 3_000_000_000,
            'item_value' => 0,
            'units_available' => 40_000,
            'condition' => 'Rusak',
            'cod_location' => '',
        ] as $field => $value) {
            $this->postJson('/api/owner/items', $this->payload([$field => $value]))
                ->assertUnprocessable()
                ->assertJsonValidationErrors($field);
        }
        $this->assertSame(0, Item::count());
    }

    public function test_owner_updates_and_hides_item_without_changing_its_link(): void
    {
        $item = $this->ownItem(['deposit' => 100_000, 'item_value' => 500_000]);

        $this->actingAs($this->owner)
            ->putJson("/api/owner/items/{$item->slug}", ['name' => 'Nama Baru', 'is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.id', $item->slug)
            ->assertJsonPath('data.name', 'Nama Baru')
            ->assertJsonPath('data.deposit', $item->deposit);

        $this->getJson("/api/catalog/items/{$item->slug}")->assertNotFound();
    }

    public function test_deposit_is_capped_by_the_item_value(): void
    {
        $this->actingAs($this->owner);

        foreach ([[250_000, 0, 125_000], [300_000, 0, 150_000], [8_000_000, 0, 1_600_000]] as [$value, $lowest, $highest]) {
            foreach ([$lowest, $highest] as $deposit) {
                $this->postJson('/api/owner/items', $this->payload(['item_value' => $value, 'deposit' => $deposit]))
                    ->assertCreated()
                    ->assertJsonPath('data.itemValue', $value);
            }
            $this->postJson('/api/owner/items', $this->payload(['item_value' => $value, 'deposit' => $highest + 1]))
                ->assertJsonValidationErrors('deposit');
        }
        $this->postJson('/api/owner/items', $this->payload(['item_value' => 250_000, 'deposit' => 200_000]))
            ->assertJsonPath('errors.deposit.0', 'Deposit maksimal Rp125.000, yaitu 50% dari nilai barang.');
        $this->postJson('/api/owner/items', $this->payload(['item_value' => null]))->assertJsonValidationErrors('item_value');
    }

    /** Mengubah salah satunya saja tetap dicek terhadap nilai yang tersimpan. */
    public function test_cap_also_applies_when_only_one_of_them_changes(): void
    {
        $item = $this->ownItem(['deposit' => 100_000, 'item_value' => 500_000]);
        $this->actingAs($this->owner);

        $this->putJson("/api/owner/items/{$item->slug}", ['deposit' => 100_001])->assertJsonValidationErrors('deposit');
        $this->putJson("/api/owner/items/{$item->slug}", ['item_value' => 400_000])->assertJsonValidationErrors('deposit');
        $this->putJson("/api/owner/items/{$item->slug}", ['item_value' => 600_000])->assertOk()->assertJsonPath('data.deposit', 100_000);
    }

    /** Barang lama tetap memakai depositnya sampai pemilik mengubah barang itu. */
    public function test_old_item_needs_a_value_only_when_edited(): void
    {
        $item = $this->ownItem(['deposit' => 400_000]);
        $this->actingAs($this->owner);

        foreach ([false, true] as $isActive) {
            $this->putJson("/api/owner/items/{$item->slug}", ['is_active' => $isActive])->assertOk()
                ->assertJsonPath('data.deposit', 400_000)
                ->assertJsonPath('data.itemValue', null);
        }
        $this->putJson("/api/owner/items/{$item->slug}", ['name' => 'Nama Baru'])->assertJsonValidationErrors('item_value');
        $this->putJson("/api/owner/items/{$item->slug}", ['name' => 'Nama Baru', 'item_value' => 1_000_000])->assertJsonValidationErrors('deposit');
        $this->putJson("/api/owner/items/{$item->slug}", ['name' => 'Nama Baru', 'item_value' => 2_000_000])->assertOk();
    }

    /** Nilai barang orang lain hanya perlu diketahui kalau menjadi batas denda. */
    public function test_catalog_shows_the_value_only_without_deposit(): void
    {
        $free = $this->ownItem(['deposit' => 0, 'item_value' => 250_000]);
        $secured = $this->ownItem(['deposit' => 100_000, 'item_value' => 500_000]);

        $this->getJson("/api/catalog/items/{$free->slug}")->assertJsonPath('data.itemValue', 250_000);
        $this->getJson("/api/catalog/items/{$secured->slug}")->assertJsonPath('data.itemValue', null);
        $this->actingAs($this->owner)->getJson("/api/owner/items/{$secured->slug}")->assertJsonPath('data.itemValue', 500_000);
    }

    public function test_other_users_cannot_touch_item(): void
    {
        $item = $this->ownItem();
        $this->actingAs(User::factory()->create());

        $this->getJson("/api/owner/items/{$item->slug}")->assertForbidden();
        $this->putJson("/api/owner/items/{$item->slug}", ['name' => 'Dibajak'])->assertForbidden();
        $this->deleteJson("/api/owner/items/{$item->slug}")->assertForbidden();
        $this->assertModelExists($item);
    }

    public function test_item_with_running_rental_cannot_be_deleted(): void
    {
        $item = $this->ownItem();
        $rental = Rental::factory()->paid()->create(['item_id' => $item->id, 'owner_id' => $this->owner->id]);
        $this->actingAs($this->owner);

        $this->deleteJson("/api/owner/items/{$item->slug}")
            ->assertConflict()
            ->assertJsonPath('message', 'Barang masih punya sewa yang berjalan. Nonaktifkan dulu agar tidak tampil di katalog.');
        $this->assertModelExists($item);

        // Riwayat sewa yang sudah selesai tetap ada walau barangnya dihapus.
        $rental->update(['status' => RentalStatus::SELESAI]);
        $this->deleteJson("/api/owner/items/{$item->slug}")->assertOk();
        $this->assertModelMissing($item);
        $this->assertModelExists($rental);
    }

    public function test_photo_is_stored_shown_replaced_and_removed(): void
    {
        $this->actingAs($this->owner);
        $data = $this->post('/api/owner/items', $this->payload(['photo' => $this->photo()]), ['Accept' => 'application/json'])
            ->assertCreated()
            ->json('data');
        $item = Item::where('slug', $data['id'])->sole();
        $first = $item->photo_path;

        Storage::disk(Item::PHOTO_DISK)->assertExists($first);
        $this->assertStringContainsString('/api/catalog/photos/', $data['imageUrl']);
        $this->get($data['imageUrl'])->assertOk();

        $this->post("/api/owner/items/{$item->slug}", ['_method' => 'PUT', 'photo' => $this->photo('baru.png', 'image/png')], ['Accept' => 'application/json'])
            ->assertOk();
        $second = $item->fresh()->photo_path;
        Storage::disk(Item::PHOTO_DISK)->assertMissing($first)->assertExists($second);

        $this->deleteJson("/api/owner/items/{$item->slug}")->assertOk();
        Storage::disk(Item::PHOTO_DISK)->assertMissing($second);
        $this->get($data['imageUrl'])->assertNotFound();
    }

    public function test_photo_must_be_a_small_image(): void
    {
        $this->actingAs($this->owner);

        foreach ([$this->photo('a.svg', 'image/svg+xml'), $this->photo('a.pdf', 'application/pdf'), $this->photo(kilobytes: 2049)] as $photo) {
            $this->post('/api/owner/items', $this->payload(['photo' => $photo]), ['Accept' => 'application/json'])
                ->assertUnprocessable()
                ->assertJsonValidationErrors('photo');
        }
    }
}
