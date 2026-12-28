<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ $title }}</title>
</head>
<body style="margin:0;padding:24px;background:#F6F5F0;font-family:Arial,sans-serif;color:#141413;">
    <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #DCD8CE;border-radius:12px;padding:28px;">
        <p style="margin:0 0 16px;font-weight:bold;color:#C83E2B;">SewaKit</p>
        <h1 style="margin:0 0 16px;font-size:20px;">{{ $title }}</h1>
        <p style="margin:0 0 12px;line-height:1.6;">Halo {{ $user->name }},</p>
        <p style="margin:0 0 24px;line-height:1.6;">{{ $body }}</p>
        @if ($code !== null)
            <p style="margin:0 0 24px;font-size:32px;font-weight:bold;letter-spacing:8px;">{{ $code }}</p>
        @endif
        @if ($url !== null)
            <p style="margin:0 0 24px;"><a href="{{ $url }}" style="display:inline-block;background:#141413;color:#FFFFFF;text-decoration:none;padding:12px 20px;border-radius:8px;">Buat kata sandi baru</a></p>
        @endif
        <p style="margin:0;line-height:1.6;color:#57554F;">Kalau bukan Anda yang meminta, abaikan email ini dan jangan bagikan isinya.</p>
    </div>
</body>
</html>
