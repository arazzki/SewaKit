<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Pemasukan saldo. rental_id unik: satu sewa hanya bisa mengisi saldo sekali.
        Schema::create('wallet_credits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('wallet_id')->index()->constrained()->cascadeOnDelete();
            $table->foreignId('rental_id')->unique()->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('amount');
            $table->timestamps();
        });

        Schema::table('withdrawals', function (Blueprint $table) {
            $table->text('reject_reason')->nullable();
            $table->foreignId('processed_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('processed_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('withdrawals', function (Blueprint $table) {
            $table->dropConstrainedForeignId('processed_by_id');
            $table->dropColumn(['reject_reason', 'processed_at']);
        });
        Schema::dropIfExists('wallet_credits');
    }
};
