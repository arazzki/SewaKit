<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Usulan titik COD yang belum dijawab. Kosong berarti tidak ada usulan. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rentals', function (Blueprint $table) {
            $table->string('cod_proposed_by', 10)->nullable();
            $table->string('cod_proposed_location')->nullable();
            $table->timestamp('cod_proposed_at')->nullable();
            $table->string('cod_proposal_note', 300)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('rentals', function (Blueprint $table) {
            $table->dropColumn(['cod_proposed_by', 'cod_proposed_location', 'cod_proposed_at', 'cod_proposal_note']);
        });
    }
};
