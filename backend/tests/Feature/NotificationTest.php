<?php

namespace Tests\Feature;

use App\Contracts\RentalDirectory;
use App\Mail\NotificationMail;
use App\Models\Notification;
use App\Models\User;
use App\Services\DummyRentalDirectory;
use App\Services\NotificationService;
use Database\Seeders\ReviewNotificationSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use RuntimeException;
use Tests\TestCase;

class NotificationTest extends TestCase
{
    use RefreshDatabase;

    private function notify(User $user, string $type = Notification::TYPE_SISTEM, ?string $key = null): Notification
    {
        return app(NotificationService::class)->send($user, $type, 'Judul', 'Pesan', email: false, dedupeKey: $key);
    }

    public function test_guest_gets_401_even_without_json_header(): void
    {
        $this->getJson('/api/notifications')->assertUnauthorized();
        $this->get('/api/notifications')->assertUnauthorized();
    }

    public function test_user_only_sees_own_notifications_and_can_filter_by_type(): void
    {
        $user = User::factory()->create();
        $this->notify($user, Notification::TYPE_TRANSAKSI);
        $this->notify($user, Notification::TYPE_PENGINGAT);
        $this->notify(User::factory()->create());

        $this->actingAs($user)->getJson('/api/notifications')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('unreadCount', 2)
            ->assertJsonPath('data.0.isRead', false);

        $this->getJson('/api/notifications?type=pengingat')->assertJsonCount(1, 'data');
        $this->getJson('/api/notifications?type=ngawur')->assertUnprocessable();
    }

    public function test_user_can_read_and_delete_own_notifications(): void
    {
        $user = User::factory()->create();
        $first = $this->notify($user);
        $this->notify($user);
        $this->actingAs($user);

        $this->patchJson("/api/notifications/{$first->id}/read")->assertOk()->assertJsonPath('data.isRead', true);
        $this->getJson('/api/notifications/unread-count')->assertJsonPath('unreadCount', 1);
        $this->patchJson('/api/notifications/read-all')->assertJsonPath('updated', 1);
        $this->deleteJson("/api/notifications/{$first->id}")->assertNoContent();
        $this->assertDatabaseMissing('notifications', ['id' => $first->id]);
    }

    public function test_user_cannot_touch_other_users_notifications(): void
    {
        $other = $this->notify(User::factory()->create());
        $this->actingAs(User::factory()->create());

        $this->patchJson("/api/notifications/{$other->id}/read")->assertNotFound();
        $this->deleteJson("/api/notifications/{$other->id}")->assertNotFound();
        $this->patchJson('/api/notifications/read-all')->assertJsonPath('updated', 0);
        $this->assertFalse($other->fresh()->is_read);
    }

    public function test_repeated_payment_webhook_sends_one_email(): void
    {
        Mail::fake();
        $user = User::factory()->create();
        $service = app(NotificationService::class);

        $service->paymentReceived($user, 'ESP32', 10);
        $service->paymentReceived($user, 'ESP32', 10);

        $this->assertDatabaseCount('notifications', 1);
        Mail::assertSent(NotificationMail::class, 1);
    }

    public function test_email_failure_does_not_break_the_caller(): void
    {
        Mail::shouldReceive('to')->andThrow(new RuntimeException('SMTP mati'));

        app(NotificationService::class)->rentalApproved(User::factory()->create(), 'ESP32', 1);

        $this->assertDatabaseCount('notifications', 1);
    }

    public function test_email_escapes_user_supplied_text(): void
    {
        $user = User::factory()->create();
        $notification = app(NotificationService::class)
            ->rentalRequested($user, '<script>x</script>', 'ESP32', 1);

        (new NotificationMail($user, $notification))
            ->assertHasSubject('[SewaKit] Pengajuan Sewa Baru')
            ->assertDontSeeInHtml('<script>', false);
    }

    public function test_reminder_command_uses_jakarta_date_and_never_repeats(): void
    {
        Mail::fake();
        // 24 Des 01:00 WIB, tetapi masih 23 Des di UTC.
        $this->travelTo('2026-12-23 18:00:00');
        $this->app->bind(RentalDirectory::class, DummyRentalDirectory::class);
        $this->seed(ReviewNotificationSeeder::class);

        $this->artisan('rentals:send-reminders')
            ->expectsOutput('Pengingat H-1: 1, pemberitahuan terlambat: 2.')
            ->assertSuccessful();
        $this->artisan('rentals:send-reminders')
            ->expectsOutput('Pengingat H-1: 0, pemberitahuan terlambat: 0.')
            ->assertSuccessful();

        $reminder = Notification::where('title', 'Pengingat Jatuh Tempo (H-1)')->sole();
        $this->assertStringContainsString('25 Desember 2026', $reminder->message);
        Mail::assertSent(NotificationMail::class, 3);
    }
}
