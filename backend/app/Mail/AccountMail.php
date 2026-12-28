<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Email keamanan akun: kode masuk admin atau tautan ganti kata sandi. */
class AccountMail extends Mailable
{
    public function __construct(
        public User $user,
        public string $title,
        public string $body,
        public ?string $code = null,
        public ?string $url = null,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "[SewaKit] {$this->title}");
    }

    public function content(): Content
    {
        return new Content(view: 'emails.account');
    }
}
