<?php

namespace Database\Seeders;

use App\Enums\HandoverStatus;
use App\Models\Handover;
use App\Models\HandoverChecklist;
use App\Models\HandoverPhoto;
use App\Models\User;
use App\Services\NotificationService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

/**
 * Data contoh Fitur 6, sama dengan frontend/src/data/dummyHandovers.ts.
 * Satu serah terima untuk tiap tahap, dengan tanggal relatif terhadap hari ini.
 *
 * Akun contoh (dipakai juga oleh data contoh Fitur 11 & 12), password: password123
 *   penyewa@sewakit.test dan pemilik@sewakit.test
 */
class HandoverSeeder extends Seeder
{
    public const RENTER_EMAIL = 'penyewa@sewakit.test';

    public const OWNER_EMAIL = 'pemilik@sewakit.test';

    /** Password akun contoh, sama dengan akun contoh di UserSeeder (Fitur 1). */
    public const DEMO_PASSWORD = 'password123';

    /** PNG 1x1 piksel sebagai pengganti foto contoh. */
    private const PLACEHOLDER_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

    public function run(): void
    {
        $renter = $this->user('Budi Santoso', self::RENTER_EMAIL, '103032400056');
        $owner = $this->user('Siti Aminah', self::OWNER_EMAIL, '103032400087');
        $today = CarbonImmutable::today(NotificationService::TIMEZONE);

        // 1. Siap COD: belum bertemu.
        $this->handover(85, $owner, $renter, [
            'item_name' => 'Paket Praktikum IoT (ESP32 + Sensor Suhu, Ultrasonik, Relay, Breadboard)',
            'start_date' => $today, 'end_date' => $today->addDays(2),
            'cod_location' => 'Open Library (Gedung Manterawu Lt. 5)', 'cod_time' => '10:00 WIB',
            'deposit_amount' => 75000, 'code' => '482915', 'status' => HandoverStatus::SiapCod,
            'components' => [
                ['id' => 'esp32', 'name' => 'ESP32 DevKit V1'],
                ['id' => 'dht22', 'name' => 'Sensor suhu DHT22'],
                ['id' => 'hcsr04', 'name' => 'Sensor ultrasonik HC-SR04'],
                ['id' => 'relay', 'name' => 'Modul relay 1 channel'],
                ['id' => 'breadboard', 'name' => 'Breadboard 830 titik'],
                ['id' => 'jumper', 'name' => 'Kabel jumper (20 buah)'],
            ],
        ]);

        // 2. Sedang disewa dan sudah lewat jatuh tempo 2 hari.
        $camera = $this->handover(79, $owner, $renter, [
            'item_name' => 'Kamera Mirrorless Sony Alpha A6400 + Lensa 16-50mm + Tripod',
            'start_date' => $today->subDays(4), 'end_date' => $today->subDays(2),
            'cod_location' => 'Selasar Gedung Kuliah Umum (GKU)', 'cod_time' => '15:30 WIB',
            'deposit_amount' => 250000, 'code' => '731604', 'status' => HandoverStatus::Disewa,
            'picked_up_at' => $today->subDays(4)->setTime(15, 40),
            'components' => [
                ['id' => 'body', 'name' => 'Body kamera Sony A6400'],
                ['id' => 'lens', 'name' => 'Lensa 16-50mm'],
                ['id' => 'battery', 'name' => 'Baterai (2 buah) dan charger'],
                ['id' => 'sdcard', 'name' => 'Kartu memori 64 GB'],
                ['id' => 'tripod', 'name' => 'Tripod'],
            ],
        ]);
        $this->checklist($camera, $renter, HandoverChecklist::STAGE_PICKUP, [
            'tripod' => ['RUSAK', 'Kunci kaki tripod kiri agak longgar sejak awal'],
        ], ['kamera-depan.png', 'tripod.png']);

        // 3. Menunggu konfirmasi pengembalian: satu probe hilang.
        $scope = $this->handover(71, $owner, $renter, [
            'item_name' => 'Oscilloscope Digital Rigol DS1054Z (4 Channel 50MHz)',
            'start_date' => $today->subDays(6), 'end_date' => $today->subDays(4),
            'cod_location' => 'Lobi Gedung TULT', 'cod_time' => '13:00 WIB',
            'deposit_amount' => 150000, 'code' => '905218',
            'status' => HandoverStatus::MenungguKonfirmasiPengembalian, 'late_days' => 0,
            // Probe hilang: seluruh deposit, sesuai FinePolicy.
            'late_fine' => 0, 'damage_fine' => 150000,
            'picked_up_at' => $today->subDays(6)->setTime(13, 10), 'returned_at' => $today->subDays(4)->setTime(16, 0),
            'components' => [
                ['id' => 'unit', 'name' => 'Unit oscilloscope'],
                ['id' => 'probe', 'name' => 'Probe (4 buah)'],
                ['id' => 'power', 'name' => 'Kabel power'],
                ['id' => 'usb', 'name' => 'Kabel USB'],
            ],
        ]);
        $this->checklist($scope, $renter, HandoverChecklist::STAGE_PICKUP, [], ['osiloskop.png', 'probe.png']);
        $this->checklist($scope, $owner, HandoverChecklist::STAGE_RETURN, [
            'probe' => ['HILANG', 'Hanya kembali 3 dari 4 probe'],
        ], ['pengembalian-probe.png'], 'Dikembalikan tepat waktu.');

        // 4. Selesai.
        $projector = $this->handover(64, $owner, $renter, [
            'item_name' => 'Proyektor Mini 3.000 Lumen',
            'start_date' => $today->subDays(12), 'end_date' => $today->subDays(11),
            'cod_location' => 'Student Center', 'cod_time' => '16:00 WIB',
            'deposit_amount' => 200000, 'code' => '316470', 'status' => HandoverStatus::Selesai, 'late_days' => 0,
            'picked_up_at' => $today->subDays(12)->setTime(16, 5), 'returned_at' => $today->subDays(11)->setTime(17, 0),
            'completed_at' => $today->subDays(11)->setTime(17, 30),
            'components' => [
                ['id' => 'projector', 'name' => 'Unit proyektor'],
                ['id' => 'hdmi', 'name' => 'Kabel HDMI 1,5 m'],
                ['id' => 'remote', 'name' => 'Remote'],
            ],
        ]);
        $this->checklist($projector, $renter, HandoverChecklist::STAGE_PICKUP, [], ['proyektor.png']);
        $this->checklist($projector, $owner, HandoverChecklist::STAGE_RETURN, [], ['proyektor-kembali.png']);
    }

    private function user(string $name, string $email, string $nim): User
    {
        $user = User::firstOrCreate(['email' => $email], [
            'name' => $name,
            'nim' => User::where('nim', $nim)->exists() ? null : $nim,
            'password' => self::DEMO_PASSWORD,
        ]);

        // Akun contoh selalu bisa dipakai login dengan password yang sama.
        if (! Hash::check(self::DEMO_PASSWORD, $user->password)) {
            $user->update(['password' => self::DEMO_PASSWORD]);
        }
        self::verifyCampus($user);

        return $user;
    }

    /** Akun contoh langsung bisa menyewa. Alamatnya sengaja dibuat jelas palsu dan tidak pernah dikirimi email. */
    public static function verifyCampus(User $user): void
    {
        if (! $user->isCampusVerified()) {
            $user->forceFill([
                'campus_email' => "contoh-akun-{$user->id}@student.telkomuniversity.ac.id",
                'campus_verified_at' => now(),
            ])->save();
        }
    }

    /** @param array<string, mixed> $attributes */
    private function handover(int $rentalId, User $owner, User $renter, array $attributes): Handover
    {
        return Handover::updateOrCreate(['rental_id' => $rentalId], [
            ...$attributes,
            'fine_limit' => $attributes['deposit_amount'],
            'owner_id' => $owner->id,
            'renter_id' => $renter->id,
        ]);
    }

    /**
     * @param  array<string, array{0: string, 1: string}>  $problems  component_id => [kondisi, catatan]; sisanya BAIK
     * @param  list<string>  $photoNames
     */
    private function checklist(Handover $handover, User $by, string $stage, array $problems, array $photoNames, ?string $note = null): void
    {
        $checklist = HandoverChecklist::updateOrCreate(
            ['handover_id' => $handover->id, 'stage' => $stage],
            [
                'filled_by_id' => $by->id,
                'general_note' => $note,
                'entries' => array_map(fn (string $id) => [
                    'component_id' => $id,
                    'condition' => $problems[$id][0] ?? 'BAIK',
                    'note' => $problems[$id][1] ?? '',
                ], $handover->componentIds()),
            ],
        );

        if ($checklist->photos()->exists()) {
            return;
        }

        foreach ($photoNames as $name) {
            $path = "handovers/{$handover->id}/{$stage}/contoh-{$name}";
            Storage::disk(HandoverPhoto::DISK)->put($path, base64_decode(self::PLACEHOLDER_PNG));
            $checklist->photos()->create(['path' => $path, 'original_name' => $name]);
        }
    }
}
