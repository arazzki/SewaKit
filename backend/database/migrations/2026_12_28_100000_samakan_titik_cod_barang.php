<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/** Titik COD barang disamakan dengan pilihan di form sewa. Riwayat sewa dan serah terima tidak diubah. */
return new class extends Migration
{
    private const RENAMED = [
        'Gedung Selaru (TULT)' => 'Lobi Gedung TULT (Telkom University Landmark Tower)',
        'Gedung Manterawu' => 'Perpustakaan Open Library (Gedung Manterawu Lt. 5)',
        'Student Center' => 'Student Center / Area Sekre UKM',
    ];

    public function up(): void
    {
        foreach (self::RENAMED as $old => $new) {
            DB::table('items')->where('cod_location', $old)->update(['cod_location' => $new]);
        }
    }

    public function down(): void
    {
        // Sengaja kosong: barang yang sejak awal memakai nama baru tidak bisa dibedakan lagi.
    }
};
