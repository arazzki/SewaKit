<?php

namespace Tests\Feature;

use App\Contracts\ItemSchedule;
use App\Data\ScheduleSlot;
use App\Models\Category;
use App\Models\Item;
use App\Models\User;
use Carbon\CarbonImmutable;
use Database\Seeders\CatalogSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CatalogTest extends TestCase
{
    use RefreshDatabase;

    private Category $iot;

    private Category $akademik;

    protected function setUp(): void
    {
        parent::setUp();

        CarbonImmutable::setTestNow('2026-12-23 10:00:00');
        $this->travelTo('2026-12-23 10:00:00');

        $this->iot = Category::factory()->create(['slug' => 'iot-elektronika', 'name' => 'IoT dan Elektronika']);
        $this->akademik = Category::factory()->create(['slug' => 'akademik', 'name' => 'Perlengkapan Akademik']);
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function item(array $attributes = []): Item
    {
        return Item::factory()->create(array_merge(['category_id' => $this->iot->id], $attributes));
    }

    public function test_list_returns_active_items_with_frontend_shape(): void
    {
        $owner = User::factory()->create(['name' => 'Sinta Maharani', 'nim' => '103032400041', 'prodi' => 'S1 Teknologi Informasi', 'phone' => '081234']);
        $this->item(['slug' => 'esp32-devkit', 'owner_id' => $owner->id]);
        $this->item(['slug' => 'disembunyikan'])->update(['is_active' => false]);

        $response = $this->getJson('/api/catalog/items')->assertOk();

        $response->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', 'esp32-devkit')
            ->assertJsonPath('data.0.category', 'iot-elektronika')
            ->assertJsonPath('data.0.ownerName', 'Sinta Maharani')
            ->assertJsonPath('data.0.ownerNim', '103032400041')
            ->assertJsonStructure([
                'data' => [['id', 'sku', 'name', 'category', 'categoryName', 'pricePerDay', 'deposit', 'ownerName', 'ownerNim', 'ownerProdi', 'completedRentals', 'codLocation', 'condition', 'unitsAvailable', 'rating', 'imageUrl', 'description', 'specs']],
                'links', 'meta' => ['current_page', 'last_page', 'per_page', 'total'],
            ]);

        // Kontak pemilik baru dibuka setelah sewa dibayar.
        $this->assertArrayNotHasKey('ownerPhone', $response->json('data.0'));
        $this->assertStringNotContainsString('081234', $response->getContent());
    }

    public function test_keyword_search_matches_name_sku_owner_and_category_case_insensitively(): void
    {
        $budi = User::factory()->create(['name' => 'Budi Santoso']);
        $this->item(['slug' => 'osc', 'name' => 'Rigol Oscilloscope', 'sku' => 'LAB-OSC-1054']);
        $this->item(['slug' => 'multimeter', 'name' => 'Multimeter Digital', 'owner_id' => $budi->id]);
        $this->item(['slug' => 'kalkulator', 'name' => 'Kalkulator Casio', 'category_id' => $this->akademik->id]);

        $this->getJson('/api/catalog/items?q=rigol')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', 'osc');
        $this->getJson('/api/catalog/items?q=lab-osc')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', 'osc');
        $this->getJson('/api/catalog/items?q=BUDI')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', 'multimeter');
        $this->getJson('/api/catalog/items?q=akademik')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', 'kalkulator');
        $this->getJson('/api/catalog/items?q=100%25')->assertJsonCount(0, 'data');
    }

    public function test_filters_by_category_price_location_and_availability(): void
    {
        $this->item(['slug' => 'murah', 'price_per_day' => 5000, 'cod_location' => 'Student Center']);
        $this->item(['slug' => 'mahal', 'price_per_day' => 75000]);
        $this->item(['slug' => 'habis', 'price_per_day' => 7000, 'units_available' => 0]);
        $this->item(['slug' => 'kalkulator', 'price_per_day' => 3000, 'category_id' => $this->akademik->id]);

        $this->getJson('/api/catalog/items?category=akademik')
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', 'kalkulator');

        $ids = fn ($response) => collect($response->json('data'))->pluck('id')->sort()->values()->all();

        $this->assertSame(['habis', 'murah'], $ids($this->getJson('/api/catalog/items?category=iot-elektronika&max_price=10000')));
        $this->assertSame(['mahal'], $ids($this->getJson('/api/catalog/items?min_price=50000')));
        $this->assertSame(['murah'], $ids($this->getJson('/api/catalog/items?location=Student%20Center')));
        $this->assertNotContains('habis', $ids($this->getJson('/api/catalog/items?available=1')));
    }

    public function test_sorting(): void
    {
        $this->item(['slug' => 'b', 'name' => 'Beta', 'price_per_day' => 20000, 'rating' => 4.2]);
        $this->item(['slug' => 'a', 'name' => 'Alpha', 'price_per_day' => 9000, 'rating' => null]);
        $this->item(['slug' => 'c', 'name' => 'Charlie', 'price_per_day' => 50000, 'rating' => 4.9, 'units_available' => 0]);

        $order = fn (string $sort) => collect($this->getJson("/api/catalog/items?sort={$sort}")->json('data'))->pluck('id')->all();

        $this->assertSame(['a', 'b', 'c'], $order('price_asc'));
        $this->assertSame(['c', 'b', 'a'], $order('price_desc'));
        $this->assertSame(['c', 'b', 'a'], $order('rating'));
        $this->assertSame(['a', 'b', 'c'], $order('name'));
        // Rekomendasi: unit yang masih tersedia dulu, baru rating.
        $this->assertSame(['b', 'a', 'c'], $order('recommended'));
    }

    public function test_date_range_hides_items_already_booked(): void
    {
        $free = $this->item(['slug' => 'kosong']);
        $booked = $this->item(['slug' => 'terisi']);

        $this->app->instance(ItemSchedule::class, new class($booked->id) implements ItemSchedule
        {
            public function __construct(private int $bookedId) {}

            public function slotsFor(Item $item, CarbonImmutable $from, CarbonImmutable $to): array
            {
                return $item->id === $this->bookedId
                    ? [new ScheduleSlot(CarbonImmutable::parse('2026-12-28'), ScheduleSlot::BOOKED, 'Disewa')]
                    : [];
            }

            public function busyItemIds(CarbonImmutable $from, CarbonImmutable $to): array
            {
                return CarbonImmutable::parse('2026-12-28')->betweenIncluded($from, $to) ? [$this->bookedId] : [];
            }
        });

        $this->getJson('/api/catalog/items?start_date=2026-12-27&end_date=2026-12-29')
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $free->slug);

        $this->getJson('/api/catalog/items?start_date=2026-12-30&end_date=2026-12-31')
            ->assertJsonCount(2, 'data');

        $this->getJson('/api/catalog/items/terisi/availability?month=2026-12')
            ->assertOk()
            ->assertJsonPath('data.month', '2026-12')
            ->assertJsonCount(31, 'data.days')
            ->assertJsonPath('data.days.21.status', 'past')        // 22 Des
            ->assertJsonPath('data.days.22.status', 'available')   // 23 Des (hari ini)
            ->assertJsonPath('data.days.27.status', 'booked')      // 28 Des
            ->assertJsonPath('data.days.27.note', 'Disewa');
    }

    public function test_date_range_hides_items_without_stock(): void
    {
        $this->item(['slug' => 'habis', 'units_available' => 0]);
        $ready = $this->item(['slug' => 'ada', 'units_available' => 1]);

        $this->getJson('/api/catalog/items?start_date=2026-12-27&end_date=2026-12-29')
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $ready->slug);
    }

    public function test_validation_errors(): void
    {
        $this->item(['slug' => 'osc']);

        $this->getJson('/api/catalog/items?category=tidak-ada')->assertUnprocessable()->assertJsonValidationErrors('category');
        $this->getJson('/api/catalog/items?min_price=50000&max_price=1000')->assertUnprocessable()->assertJsonValidationErrors('max_price');
        $this->getJson('/api/catalog/items?start_date=2026-12-28')->assertUnprocessable()->assertJsonValidationErrors('end_date');
        $this->getJson('/api/catalog/items?start_date=2026-12-28&end_date=2026-12-27')->assertUnprocessable()->assertJsonValidationErrors('end_date');
        $this->getJson('/api/catalog/items?start_date=2026-12-01&end_date=2026-12-02')->assertUnprocessable()->assertJsonValidationErrors('start_date');
        $this->getJson('/api/catalog/items?sort=acak')->assertUnprocessable()->assertJsonValidationErrors('sort');
        $this->getJson('/api/catalog/items?per_page=500')->assertUnprocessable()->assertJsonValidationErrors('per_page');
        $this->getJson('/api/catalog/items/osc/availability?month=2026-13')->assertUnprocessable()->assertJsonValidationErrors('month');
    }

    public function test_detail_returns_specs_and_hides_inactive_or_unknown_items(): void
    {
        $this->item(['slug' => 'osc', 'specs' => [['label' => 'Bandwidth', 'value' => '50 MHz']]]);
        $this->item(['slug' => 'nonaktif', 'is_active' => false]);

        $this->getJson('/api/catalog/items/osc')
            ->assertOk()
            ->assertJsonPath('data.id', 'osc')
            ->assertJsonPath('data.specs.0.label', 'Bandwidth');

        $this->getJson('/api/catalog/items/nonaktif')->assertNotFound();
        $this->getJson('/api/catalog/items/tidak-ada')->assertNotFound()->assertJsonPath('message', 'Barang tidak ditemukan.');
    }

    public function test_categories_and_filters_count_only_active_items(): void
    {
        $this->item(['price_per_day' => 5000, 'cod_location' => 'Student Center']);
        $this->item(['price_per_day' => 45000, 'cod_location' => 'Gedung Selaru (TULT)']);
        $this->item(['price_per_day' => 99000, 'is_active' => false]);

        $this->getJson('/api/catalog/categories')
            ->assertOk()
            ->assertJsonFragment(['slug' => 'iot-elektronika', 'itemCount' => 2])
            ->assertJsonFragment(['slug' => 'akademik', 'itemCount' => 0]);

        $this->getJson('/api/catalog/filters')
            ->assertOk()
            ->assertJsonPath('data.priceRange', ['min' => 5000, 'max' => 45000])
            ->assertJsonPath('data.codLocations', ['Gedung Selaru (TULT)', 'Student Center']);
    }

    public function test_titik_cod_barang_contoh_memakai_nama_yang_sama_dengan_form_sewa(): void
    {
        $this->seed(CatalogSeeder::class);

        // Sama dengan COD_POINTS di frontend/src/lib/cod.ts.
        $this->assertEmpty(array_diff($this->getJson('/api/catalog/filters')->json('data.codLocations'), [
            'Lobi Gedung TULT (Telkom University Landmark Tower)',
            'Perpustakaan Open Library (Gedung Manterawu Lt. 5)',
            'Selasar Gedung Kuliah Umum (GKU / Tokong Nanas)',
            'Student Center / Area Sekre UKM',
        ]));
    }

    public function test_seeder_fills_catalog_from_frontend_data_and_can_run_twice(): void
    {
        $this->seed(CatalogSeeder::class);
        $this->seed(CatalogSeeder::class);

        $this->assertSame(12, Item::count());
        $this->getJson('/api/catalog/items/oscilloscope-rigol-ds1054z')
            ->assertOk()
            ->assertJsonPath('data.sku', 'LAB-OSC-1054')
            ->assertJsonPath('data.pricePerDay', 45000)
            ->assertJsonPath('data.rating', 4.9);
    }
}
