<?php

namespace App\Mail;

use App\Models\Notification;
use App\Models\User;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class NotificationMail extends Mailable
{
    public function __construct(public User $user, public Notification $notification) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "[SewaKit] {$this->notification->title}");
    }

    public function content(): Content
    {
        return new Content(view: 'emails.notification', with: [
            'url' => rtrim((string) config('app.frontend_url'), '/').'/notifications',
        ]);
    }
}
