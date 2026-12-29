<?php

namespace Tests\Feature;

use App\Contracts\RentalDirectory;
use App\Data\RentalInfo;
use App\Models\Item;
use App\Models\Rental;
use App\Models\Review;
use App\Models\User;
use App\Services\EmptyRentalDirectory;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ReviewTest extends TestCase
{
    use RefreshDatabase;

    private User $renter;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        $this->renter = User::factory()->create();
        $this->owner = User::factory()->create();
        $renterId = $this->renter->id;
        $ownerId = $this->owner->id;

        // Sewa ganjil sudah selesai, sewa genap masih berjalan.
        $this->app->instance(RentalDirectory::class, new class($renterId, $ownerId) extends EmptyRentalDirectory
        {
            public function __construct(private int $renterId, private int $ownerId) {}

            public function find(int $rentalId): ?RentalInfo
            {
                return $rentalId > 10 ? null : new RentalInfo(
                    $rentalId, 7, 'ESP32', $this->ownerId, $this->renterId, CarbonImmutable::now(), $rentalId % 2 === 1);
            }
        });
    }

    private function payload(array $override = []): array
    {
        return [...['rental_id' => 1, 'rating' => 5, 'comment' => 'Mantap'], ...$override];
    }

    private function review(User $as, array $override = []): Review
    {
        $id = $this->actingAs($as)->postJson('/api/reviews', $this->payload($override))->assertCreated()->json('data.id');

        return Review::findOrFail($id);
    }

    public function test_guest_can_read_but_not_write(): void
    {
        $this->getJson('/api/reviews')->assertOk()->assertJsonPath('summary.total', 0);
        $this->postJson('/api/reviews', $this->payload())->assertUnauthorized();
    }

    public function test_both_parties_can_review_each_other_once(): void
    {
        $this->review($this->renter);
        $this->review($this->owner, ['rating' => 4]);

        $this->assertDatabaseHas('reviews', ['reviewer_id' => $this->renter->id, 'reviewee_id' => $this->owner->id, 'reviewer_role' => 'penyewa']);
        $this->assertDatabaseHas('reviews', ['reviewer_id' => $this->owner->id, 'reviewee_id' => $this->renter->id, 'reviewer_role' => 'pemilik']);
        $this->assertDatabaseHas('notifications', ['user_id' => $this->owner->id, 'title' => 'Ulasan Baru']);

        $this->actingAs($this->renter)->postJson('/api/reviews', $this->payload())->assertConflict();
    }

    public function test_only_parties_of_a_completed_rental_can_review(): void
    {
        $this->actingAs(User::factory()->create())->postJson('/api/reviews', $this->payload())->assertNotFound();
        $this->actingAs($this->renter)->postJson('/api/reviews', $this->payload(['rental_id' => 99]))->assertNotFound();
        $this->postJson('/api/reviews', $this->payload(['rental_id' => 2]))->assertUnprocessable();
        $this->assertDatabaseCount('reviews', 0);
    }

    public function test_input_is_validated(): void
    {
        $this->actingAs($this->renter);

        $this->postJson('/api/reviews', $this->payload(['rating' => 6, 'comment' => '']))
            ->assertJsonValidationErrors(['rating', 'comment']);
        $this->postJson('/api/reviews', $this->payload(['image' => UploadedFile::fake()->create('shell.php', 1, 'text/x-php')]))
            ->assertJsonValidationErrors('image');
    }

    public function test_photo_is_stored(): void
    {
        Storage::fake('public');

        $review = $this->review($this->renter, ['image' => UploadedFile::fake()->image('bukti.jpg')]);

        Storage::disk('public')->assertExists($review->image_path);
        $this->assertStringContainsString($review->image_path, $this->getJson('/api/reviews')->json('data.0.image'));
    }

    public function test_summary_per_item_only_counts_renter_reviews(): void
    {
        $this->review($this->renter, ['rating' => 5]);
        $this->review($this->renter, ['rental_id' => 3, 'rating' => 4]);
        $this->review($this->owner, ['rating' => 1]);

        $this->getJson('/api/reviews?item_id=7')
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('summary.average', 4.5)
            ->assertJsonPath('summary.distribution.5', 1);
        $this->getJson("/api/reviews?user_id={$this->renter->id}")->assertJsonPath('summary.total', 1);
    }

    public function test_only_reviewee_can_reply_once(): void
    {
        $review = $this->review($this->renter);

        $this->getJson('/api/reviews')->assertJsonPath('data.0.canReply', false);
        $this->postJson("/api/reviews/{$review->id}/reply", ['reply' => 'Halo'])->assertForbidden();
        $this->actingAs($this->owner)->getJson('/api/reviews')->assertJsonPath('data.0.canReply', true);
        $this->postJson("/api/reviews/{$review->id}/reply", ['reply' => 'Makasih'])
            ->assertOk()
            ->assertJsonPath('data.ownerReply', 'Makasih')
            ->assertJsonPath('data.canReply', false);
        $this->postJson("/api/reviews/{$review->id}/reply", ['reply' => 'Ubah'])->assertConflict();
    }

    public function test_helpful_vote_toggles_once_per_user(): void
    {
        $review = $this->review($this->renter);

        $this->postJson("/api/reviews/{$review->id}/helpful")->assertForbidden();
        $this->actingAs($this->owner);
        $this->postJson("/api/reviews/{$review->id}/helpful")->assertJson(['helpful' => 1, 'isHelpful' => true]);
        $this->postJson("/api/reviews/{$review->id}/helpful")->assertJson(['helpful' => 0, 'isHelpful' => false]);
    }

    public function test_reviews_are_refused_while_rental_data_is_unavailable(): void
    {
        $this->app->bind(RentalDirectory::class, EmptyRentalDirectory::class);

        $this->actingAs($this->renter)->postJson('/api/reviews', $this->payload())->assertNotFound();
    }

    public function test_user_reputation_is_shown_on_items_and_rentals(): void
    {
        $this->review($this->renter, ['rating' => 5]);
        $this->review($this->renter, ['rental_id' => 3, 'rating' => 4]);
        $this->review($this->owner, ['rating' => 3]);
        $item = Item::factory()->create(['owner_id' => $this->owner->id]);
        $rental = Rental::factory()->create(['owner_id' => $this->owner->id, 'renter_id' => $this->renter->id]);

        foreach (["/api/catalog/items/{$item->slug}" => 'data', '/api/catalog/items' => 'data.0'] as $url => $path) {
            $this->getJson($url)
                ->assertJsonPath("{$path}.itemId", $item->id)
                ->assertJsonPath("{$path}.ownerId", $this->owner->id)
                ->assertJsonPath("{$path}.ownerRating", ['average' => 4.5, 'total' => 2]);
        }

        $this->actingAs($this->owner);
        foreach (["/api/rentals/{$rental->id}" => 'data', '/api/rentals?role=owner' => 'data.0'] as $url => $path) {
            $this->getJson($url)
                ->assertJsonPath("{$path}.ownerRating.average", 4.5)
                ->assertJsonPath("{$path}.renterRating", ['average' => 3, 'total' => 1]);
        }
    }

    public function test_user_without_reviews_has_an_empty_reputation(): void
    {
        $item = Item::factory()->create(['owner_id' => $this->owner->id]);

        $this->getJson("/api/catalog/items/{$item->slug}")->assertJsonPath('data.ownerRating', ['average' => 0, 'total' => 0]);
    }

    /** Nama orang yang belum pernah diulas tidak boleh bisa dicari lewat nomor akunnya. */
    public function test_filtered_reviews_name_their_subject(): void
    {
        $item = Item::factory()->create(['id' => 7, 'name' => 'ESP32 DevKit']);
        $this->getJson("/api/reviews?user_id={$this->owner->id}")->assertJsonPath('subject', null);

        $this->review($this->renter);

        $this->getJson("/api/reviews?user_id={$this->owner->id}")->assertJsonPath('subject', $this->owner->name);
        $this->getJson("/api/reviews?item_id={$item->id}")->assertJsonPath('subject', 'ESP32 DevKit');
        $this->getJson('/api/reviews')->assertJsonPath('subject', null);
    }
}
