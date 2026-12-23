<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Data kampus pemilik barang yang ditampilkan di katalog (Fitur 5).
 *
 * Kolom dibuat nullable dan hanya ditambahkan jika belum ada, supaya tidak
 * bentrok dengan migration akun milik Fitur 1 (Login dan Manajemen Akun).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'nim')) {
                $table->string('nim', 20)->nullable()->unique()->after('name');
            }
            if (! Schema::hasColumn('users', 'prodi')) {
                $table->string('prodi')->nullable()->after('nim');
            }
            if (! Schema::hasColumn('users', 'phone')) {
                $table->string('phone', 20)->nullable()->after('email');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            foreach (['phone', 'prodi'] as $column) {
                if (Schema::hasColumn('users', $column)) {
                    $table->dropColumn($column);
                }
            }
            if (Schema::hasColumn('users', 'nim')) {
                $table->dropUnique(['nim']);
                $table->dropColumn('nim');
            }
        });
    }
};
