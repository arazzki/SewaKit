<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Sengaja tidak memakai tabel payments: uang di sana bisa dikembalikan otomatis ke penyewa.
        Schema::create('fine_bills', function (Blueprint $table) {
            $table->id();
            $table->foreignId('rental_id')->unique()->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('amount');
            $table->string('status', 20)->default('UNPAID')->index();
            // Tagihan Xendit yang sedang terbuka. Kosong lagi setelah kedaluwarsa.
            $table->string('external_id')->nullable()->unique();
            $table->string('xendit_invoice_id')->nullable()->index();
            $table->text('invoice_url')->nullable();
            $table->json('xendit_payload')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->foreignId('waived_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('waive_reason')->nullable();
            $table->timestamp('waived_at')->nullable();
            $table->timestamps();
        });

        Schema::table('wallet_credits', function (Blueprint $table) {
            $table->string('type', 10)->default('RENT');
            // Satu sewa bisa mengisi saldo dua kali: sekali uang sewa, sekali denda.
            $table->unique(['rental_id', 'type']);
            $table->dropUnique(['rental_id']);
        });
    }

    public function down(): void
    {
        // Uangnya sudah masuk saldo, jadi catatannya digabung ke baris uang sewa, bukan dibuang.
        foreach (DB::table('wallet_credits')->where('type', 'FINE')->get() as $fine) {
            DB::table('wallet_credits')->where(['rental_id' => $fine->rental_id, 'type' => 'RENT'])->increment('amount', $fine->amount);
            DB::table('wallet_credits')->where('id', $fine->id)->delete();
        }

        Schema::table('wallet_credits', function (Blueprint $table) {
            $table->unique(['rental_id']);
            $table->dropUnique(['rental_id', 'type']);
            $table->dropColumn('type');
        });
        Schema::dropIfExists('fine_bills');
    }
};
