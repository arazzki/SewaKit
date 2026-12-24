<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('rental_id')->index();
            $table->string('external_id')->unique();
            $table->string('xendit_invoice_id')->nullable()->index();
            $table->text('invoice_url')->nullable();
            $table->unsignedBigInteger('rental_amount');
            $table->unsignedBigInteger('deposit_amount');
            $table->unsignedBigInteger('total_amount');
            $table->unsignedBigInteger('refunded_amount')->default(0);
            $table->string('status', 30)->default('PENDING')->index();
            $table->timestamp('expired_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            // Terisi kalau Xendit menolak pengembalian dana; perlu ditangani Admin.
            $table->text('refund_error')->nullable();
            $table->json('xendit_payload')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};
