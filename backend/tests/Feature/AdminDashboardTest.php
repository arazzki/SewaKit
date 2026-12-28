<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Models\Handover;
use App\Models\Item;
use App\Models\Rental;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminDashboardTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;

    private User $renter;

    protected function setUp(): void
    {
        parent::setUp();

        $this->owner = User::factory()->create(['created_at' => now()->subMonth()]);
        $this->renter = User::factory()->create(['nim' => '103032400099']);
    }

    private function actingAsAdmin(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
    }

    private function rental(RentalStatus $status, array $attributes = []): Rental
    {
        return Rental::factory()->create([
            'owner_id' => $this->owner->id,
            'renter_id' => $this->renter->id,
            'status' => $status,
            ...$attributes,
        ]);
    }

    public function test_only_admin_can_open_dashboard(): void
    {
        foreach (['/api/admin/dashboard', '/api/admin/rentals'] as $url) {
            $this->getJson($url)->assertUnauthorized();
        }

        Sanctum::actingAs($this->renter);
        foreach (['/api/admin/dashboard', '/api/admin/rentals'] as $url) {
            $this->getJson($url)->assertForbidden();
        }
    }

    public function test_dashboard_is_zero_without_data(): void
    {
        $this->actingAsAdmin();

        $this->getJson('/api/admin/dashboard')->assertOk()
            ->assertJsonPath('data.rentals', ['active' => 0, 'overdue' => 0])
            ->assertJsonPath('data.heldFunds', 0)
            ->assertJsonPath('data.codLocations', []);
    }

    public function test_dashboard_summarizes_real_data(): void
    {
        Item::factory()->for($this->owner, 'owner')->create(['is_active' => true]);
        Item::factory()->for($this->owner, 'owner')->create(['is_active' => false]);

        // Belum dibayar atau sudah tuntas: uangnya tidak sedang ditahan.
        $this->rental(RentalStatus::MENUNGGU_PERSETUJUAN);
        $this->rental(RentalStatus::DISETUJUI_MENUNGGU_BAYAR);
        $this->rental(RentalStatus::SELESAI);
        // Ditahan: 100.000 sewa + 200.000 deposit masing-masing.
        $this->rental(RentalStatus::SIAP_COD);
        $this->rental(RentalStatus::SENGKETA);
        $this->rental(RentalStatus::DISEWA, ['end_date' => now('Asia/Jakarta')->toDateString()]);
        $this->rental(RentalStatus::DISEWA, ['end_date' => now('Asia/Jakarta')->subDay()->toDateString()]);
        $this->rental(RentalStatus::MENUNGGU_KONFIRMASI_PENGEMBALIAN);

        $people = ['owner_id' => $this->owner->id, 'renter_id' => $this->renter->id];
        Handover::factory()->count(2)->create([...$people, 'cod_location' => 'Selasar GKU', 'picked_up_at' => now()->subDay()]);
        Handover::factory()->create([...$people, 'cod_location' => 'Lobi TULT', 'picked_up_at' => now()->subDays(2)]);
        Handover::factory()->create([...$people, 'cod_location' => 'Lobi TULT', 'picked_up_at' => now()->subDays(40)]);
        Handover::factory()->create([...$people, 'cod_location' => 'Lobi TULT', 'picked_up_at' => null]);

        $this->actingAsAdmin();
        $this->getJson('/api/admin/dashboard')->assertOk()->assertExactJson(['data' => [
            'users' => ['total' => 2, 'newThisWeek' => 1],
            'items' => ['total' => 2, 'active' => 1],
            'rentals' => ['active' => 3, 'overdue' => 1],
            'heldFunds' => 1_500_000,
            'codLocations' => [
                ['location' => 'Selasar GKU', 'count' => 2],
                ['location' => 'Lobi TULT', 'count' => 1],
            ],
        ]]);
    }

    public function test_admin_lists_and_filters_all_rentals(): void
    {
        $this->rental(RentalStatus::SELESAI);
        $latest = $this->rental(RentalStatus::DISEWA);
        $this->actingAsAdmin();

        $this->getJson('/api/admin/rentals')->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0', [
                'id' => $latest->id,
                'itemName' => 'ESP32 DevKit V1',
                'renterName' => $this->renter->name,
                'renterNim' => '103032400099',
                'ownerName' => $this->owner->name,
                'codLocation' => 'Lobi Gedung TULT',
                'total' => 300_000,
                'status' => 'DISEWA',
                'createdAt' => $latest->created_at->toIso8601String(),
            ]);

        $this->getJson('/api/admin/rentals?status[]=SELESAI')->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.status', 'SELESAI');
        $this->getJson('/api/admin/rentals?status[]=NGAWUR')->assertUnprocessable();
    }

    public function test_seeded_admin_can_login_and_seeding_twice_is_safe(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->seed(DatabaseSeeder::class);

        // Kata sandinya benar kalau server lanjut meminta kode.
        $this->postJson('/api/auth/login', [
            'login' => 'admin.sewakit@telkomuniversity.ac.id',
            'password' => 'password123',
        ])->assertStatus(202)->assertJsonPath('otpRequired', true);
    }
}
