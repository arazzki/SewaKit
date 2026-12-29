<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // Diisi setelah kodenya benar. Unik, jadi satu mahasiswa hanya punya satu akun terverifikasi.
            $table->string('campus_email')->nullable()->unique();
            $table->timestamp('campus_verified_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['campus_email']);
            $table->dropColumn(['campus_email', 'campus_verified_at']);
        });
    }
};
