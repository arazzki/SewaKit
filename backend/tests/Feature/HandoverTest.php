<?php

namespace Tests\Feature;

use App\Enums\HandoverStatus;
use App\Models\Handover;
use App\Models\HandoverPhoto;
use App\Models\Notification;
use App\Models\User;
use App\Services\HandoverService;
use Carbon\CarbonImmutable;
use Database\Seeders\HandoverSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class HandoverTest extends TestCase
{
    use RefreshDatabase;

    private User $renter;

    private User $owner;

    private Handover $handover;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake(HandoverPhoto::DISK);
        $this->travelTo(CarbonImmutable::parse('2026-12-24 10:00:00', 'Asia/Jakarta'));

        $this->renter = User::factory()->create(['name' => 'Budi Penyewa', 'nim' => '103032400056']);
        $this->owner = User::factory()->create(['name' => 'Siti Pemilik', 'nim' => '103032400087']);
        $this->handover = Handover::factory()->create([
            'renter_id' => $this->renter->id,
            'owner_id' => $this->owner->id,
            'code' => '482915',
            'start_date' => '2026-12-24',
            'end_date' => '2026-12-26',
        ]);
    }

    /** @return array<string, mixed> */
    private function checklist(array $override = []): array
    {
        return array_merge([
            'entries' => [
                ['component_id' => 'board', 'condition' => 'BAIK', 'note' => ''],
                ['component_id' => 'kabel', 'condition' => 'RUSAK', 'note' => 'Ujung kabel agak longgar'],
            ],
            'general_note' => 'Diterima di lobi TULT.',
            'photos' => [UploadedFile::fake()->create('barang.jpg', 200, 'image/jpeg')],
        ], $override);
    }

    private function url(string $path = ''): string
    {
        return "/api/handovers/{$this->handover->id}{$path}";
    }

    private function moveTo(HandoverStatus $status): void
    {
        $this->actingAs($this->renter)->post($this->url('/pickup/checklist'), $this->checklist())->assertOk();
        if ($status === HandoverStatus::SiapCod) {
            return;
        }
        $this->actingAs($this->owner)->postJson($this->url('/pickup/confirm'), ['code' => '482915'])->assertOk();
        if ($status === HandoverStatus::Disewa) {
            return;
        }
        $this->actingAs($this->owner)->post($this->url('/return/checklist'), $this->checklist([
            'entries' => [
                ['component_id' => 'board', 'condition' => 'BAIK'],
                ['component_id' => 'kabel', 'condition' => 'BAIK'],
            ],
        ]))->assertOk();
    }

    public function test_requires_login_and_hides_handovers_from_other_users(): void
    {
        $this->getJson('/api/handovers')->assertUnauthorized();
        $this->getJson($this->url())->assertUnauthorized();

        $stranger = User::factory()->create();
        $this->actingAs($stranger)->getJson('/api/handovers')->assertOk()->assertJsonCount(0, 'data');
        $this->actingAs($stranger)->getJson($this->url())->assertNotFound();
        $this->actingAs($stranger)->postJson($this->url('/pickup/confirm'), ['code' => '482915'])->assertNotFound();
        $this->actingAs($this->renter)->getJson('/api/handovers/999999')->assertNotFound()
            ->assertJsonPath('message', 'Serah terima tidak ditemukan.');
    }

    public function test_only_the_renter_sees_the_handover_code(): void
    {
        $this->actingAs($this->renter)->getJson($this->url())
            ->assertOk()
            ->assertJsonPath('data.myRole', 'PENYEWA')
            ->assertJsonPath('data.handoverCode', '482915')
            ->assertJsonPath('data.status', 'SIAP_COD')
            ->assertJsonPath('data.renterNim', '103032400056');

        $response = $this->actingAs($this->owner)->getJson($this->url())
            ->assertOk()
            ->assertJsonPath('data.myRole', 'PEMILIK')
            ->assertJsonPath('data.handoverCode', null);
        $this->assertStringNotContainsString('482915', $response->getContent());

        $this->actingAs($this->owner)->getJson('/api/handovers')->assertJsonPath('data.0.handoverCode', null);
    }

    public function test_full_flow_until_completed(): void
    {
        // 1. Penyewa mengisi checklist serah terima.
        $this->actingAs($this->renter)->post($this->url('/pickup/checklist'), $this->checklist())
            ->assertOk()
            ->assertJsonPath('data.status', 'SIAP_COD')
            ->assertJsonPath('data.pickupChecklist.filledBy', 'PENYEWA')
            ->assertJsonPath('data.pickupChecklist.entries.1.condition', 'RUSAK')
            ->assertJsonPath('data.pickupChecklist.generalNote', 'Diterima di lobi TULT.')
            ->assertJsonCount(1, 'data.pickupChecklist.photos');

        // 2. Pemilik memasukkan kode.
        $this->actingAs($this->owner)->postJson($this->url('/pickup/confirm'), ['code' => '482915'])
            ->assertOk()->assertJsonPath('data.status', 'DISEWA');

        // 3. Pemilik mengisi checklist pengembalian, 2 hari setelah jatuh tempo.
        $this->travelTo(CarbonImmutable::parse('2026-12-28 09:00:00', 'Asia/Jakarta'));
        $this->actingAs($this->owner)->post($this->url('/return/checklist'), $this->checklist([
            'entries' => [
                ['component_id' => 'board', 'condition' => 'BAIK'],
                ['component_id' => 'kabel', 'condition' => 'HILANG', 'note' => 'Kabel tidak dikembalikan'],
            ],
            'general_note' => null,
        ]))
            ->assertOk()
            ->assertJsonPath('data.status', 'MENUNGGU_KONFIRMASI_PENGEMBALIAN')
            ->assertJsonPath('data.returnLateDays', 2)
            ->assertJsonPath('data.returnChecklist.filledBy', 'PEMILIK')
            ->assertJsonPath('data.returnChecklist.entries.1.condition', 'HILANG');

        // 4. Penyewa setuju.
        $this->actingAs($this->renter)->postJson($this->url('/return/confirm'))
            ->assertOk()->assertJsonPath('data.status', 'SELESAI');

        $this->assertNotNull($this->handover->fresh()->completed_at);
        // Tiap langkah memberi notifikasi ke pihak lain; di akhir penyewa juga dikabari soal deposit.
        $this->assertSame(2, Notification::where('user_id', $this->owner->id)->count());
        $this->assertSame(3, Notification::where('user_id', $this->renter->id)->count());
    }

    public function test_return_within_deadline_is_not_late(): void
    {
        $this->moveTo(HandoverStatus::MenungguKonfirmasiPengembalian);

        $this->actingAs($this->renter)->getJson($this->url())->assertJsonPath('data.returnLateDays', 0);
    }

    public function test_renter_can_dispute_the_return_checklist(): void
    {
        $this->moveTo(HandoverStatus::MenungguKonfirmasiPengembalian);

        $this->actingAs($this->renter)->postJson($this->url('/return/dispute'), ['reason' => 'terlalu'])
            ->assertUnprocessable()->assertJsonValidationErrors('reason');

        $this->actingAs($this->renter)->postJson($this->url('/return/dispute'), ['reason' => 'Kabel sudah saya kembalikan di dalam tas.'])
            ->assertOk()
            ->assertJsonPath('data.status', 'SENGKETA')
            ->assertJsonPath('data.disputeReason', 'Kabel sudah saya kembalikan di dalam tas.');

        $this->actingAs($this->renter)->postJson($this->url('/return/confirm'))->assertConflict();
    }

    public function test_each_step_is_limited_to_the_right_role_and_status(): void
    {
        // Pemilik tidak boleh mengisi checklist serah terima.
        $this->actingAs($this->owner)->post($this->url('/pickup/checklist'), $this->checklist())->assertForbidden();
        // Kode belum bisa dimasukkan sebelum penyewa mengisi checklist.
        $this->actingAs($this->owner)->postJson($this->url('/pickup/confirm'), ['code' => '482915'])->assertConflict();
        // Penyewa tidak boleh memasukkan kode sendiri.
        $this->actingAs($this->renter)->post($this->url('/pickup/checklist'), $this->checklist())->assertOk();
        $this->actingAs($this->renter)->postJson($this->url('/pickup/confirm'), ['code' => '482915'])->assertForbidden();
        // Checklist tidak bisa diisi dua kali.
        $this->actingAs($this->renter)->post($this->url('/pickup/checklist'), $this->checklist())->assertConflict();
        // Pengembalian belum bisa dicatat sebelum barang diterima.
        $this->actingAs($this->owner)->post($this->url('/return/checklist'), $this->checklist())->assertConflict();
        $this->actingAs($this->renter)->postJson($this->url('/return/confirm'))->assertConflict();
    }

    public function test_wrong_code_is_rejected_and_locked_after_five_attempts(): void
    {
        $this->moveTo(HandoverStatus::SiapCod);

        $this->actingAs($this->owner)->postJson($this->url('/pickup/confirm'), ['code' => '12345'])
            ->assertUnprocessable()->assertJsonValidationErrors('code');

        for ($i = 0; $i < 5; $i++) {
            $this->actingAs($this->owner)->postJson($this->url('/pickup/confirm'), ['code' => '000000'])
                ->assertUnprocessable()->assertJsonPath('message', 'Kode serah terima salah.');
        }

        // Kode benar pun ditolak sementara setelah 5 kali salah.
        $this->actingAs($this->owner)->postJson($this->url('/pickup/confirm'), ['code' => '482915'])
            ->assertTooManyRequests();
        $this->assertSame(HandoverStatus::SiapCod, $this->handover->fresh()->status);
    }

    public function test_checklist_validation(): void
    {
        $post = fn (array $override) => $this->actingAs($this->renter)->post($this->url('/pickup/checklist'), $this->checklist($override), ['Accept' => 'application/json']);

        $post(['photos' => []])->assertUnprocessable()->assertJsonValidationErrors('photos');
        $post(['photos' => [UploadedFile::fake()->create('dokumen.pdf', 10, 'application/pdf')]])
            ->assertUnprocessable()->assertJsonValidationErrors('photos.0');
        $post(['entries' => [['component_id' => 'board', 'condition' => 'BAIK']]])
            ->assertUnprocessable()->assertJsonValidationErrors('entries');
        $post(['entries' => [
            ['component_id' => 'board', 'condition' => 'BAIK'],
            ['component_id' => 'kabel', 'condition' => 'RUSAK', 'note' => ''],
        ]])->assertUnprocessable()->assertJsonValidationErrors('entries.1.note');
        $post(['entries' => [
            ['component_id' => 'board', 'condition' => 'BAIK'],
            ['component_id' => 'kabel', 'condition' => 'LECET'],
        ]])->assertUnprocessable()->assertJsonValidationErrors('entries.1.condition');

        $this->assertSame(0, $this->handover->checklists()->count());
    }

    public function test_photos_can_only_be_downloaded_by_the_parties(): void
    {
        $this->moveTo(HandoverStatus::SiapCod);
        $photoUrl = $this->actingAs($this->owner)->getJson($this->url())->json('data.pickupChecklist.photos.0.url');

        $this->actingAs($this->owner)->get($photoUrl)->assertOk();
        $this->actingAs($this->renter)->get($photoUrl)->assertOk();
        $this->actingAs(User::factory()->create())->getJson($photoUrl)->assertNotFound();

        $other = Handover::factory()->create(['renter_id' => $this->renter->id]);
        $photoId = $this->handover->pickupChecklist->photos->first()->id;
        $this->actingAs($this->renter)->getJson("/api/handovers/{$other->id}/photos/{$photoId}")->assertNotFound();
    }

    public function test_list_can_be_filtered_by_status_and_role(): void
    {
        Handover::factory()->create(['renter_id' => $this->owner->id, 'owner_id' => $this->renter->id, 'status' => HandoverStatus::Disewa]);

        $this->actingAs($this->renter)->getJson('/api/handovers')->assertJsonCount(2, 'data');
        $this->actingAs($this->renter)->getJson('/api/handovers?role=PENYEWA')->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $this->handover->id);
        $this->actingAs($this->renter)->getJson('/api/handovers?status=DISEWA')->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.myRole', 'PEMILIK');
        $this->actingAs($this->renter)->getJson('/api/handovers?status=ACAK')->assertUnprocessable();
    }

    public function test_open_creates_one_handover_per_rental(): void
    {
        $service = app(HandoverService::class);
        $args = [555, $this->owner, $this->renter, 'Multimeter Digital', CarbonImmutable::parse('2026-12-27'),
            CarbonImmutable::parse('2026-12-28'), 'Student Center', 75000, 75000];

        $first = $service->open(...$args);
        $second = $service->open(...$args);

        $this->assertTrue($first->is($second));
        $this->assertMatchesRegularExpression('/^\d{6}$/', $first->code);
        $this->assertSame([['id' => 'unit', 'name' => 'Multimeter Digital']], $first->components);
        $this->assertSame(HandoverStatus::SiapCod, $first->status);
    }

    public function test_seeder_creates_one_handover_per_stage_and_can_run_twice(): void
    {
        $this->seed(HandoverSeeder::class);
        $this->seed(HandoverSeeder::class);

        $this->assertSame(
            ['DISEWA', 'MENUNGGU_KONFIRMASI_PENGEMBALIAN', 'SELESAI', 'SIAP_COD'],
            Handover::where('rental_id', '<', 1000)->pluck('status')->map->value->sort()->values()->all(),
        );
        $renter = User::where('email', HandoverSeeder::RENTER_EMAIL)->first();
        $this->actingAs($renter)->getJson('/api/handovers?role=PENYEWA')->assertJsonCount(4, 'data');
    }
}
