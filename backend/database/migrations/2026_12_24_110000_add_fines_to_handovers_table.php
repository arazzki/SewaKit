<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Fitur 10: denda dan keputusan sengketa. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('handovers', function (Blueprint $table) {
            // Hitungan sistem saat barang dikembalikan, sebelum dibatasi deposit.
            $table->unsignedBigInteger('late_fine')->nullable();
            $table->unsignedBigInteger('damage_fine')->nullable();
            // Denda akhir: disetujui penyewa atau diputuskan Admin.
            $table->unsignedBigInteger('fine_amount')->nullable();
            $table->text('resolution_note')->nullable();
            $table->foreignId('resolved_by_id')->nullable()->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('handovers', function (Blueprint $table) {
            $table->dropConstrainedForeignId('resolved_by_id');
            $table->dropColumn(['late_fine', 'damage_fine', 'fine_amount', 'resolution_note']);
        });
    }
};
