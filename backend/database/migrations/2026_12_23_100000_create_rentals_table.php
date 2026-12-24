<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rentals', function (Blueprint $table) {
            $table->id();
            // Sengaja bukan foreign key: riwayat sewa tetap ada (lihat item_name) walau barangnya dihapus.
            $table->unsignedBigInteger('item_id')->index();
            $table->string('item_name');
            $table->foreignId('owner_id')->index()->constrained('users')->restrictOnDelete();
            $table->foreignId('renter_id')->index()->constrained('users')->restrictOnDelete();
            $table->date('start_date');
            $table->date('end_date');
            $table->unsignedInteger('total_days');
            $table->unsignedBigInteger('rental_cost');
            $table->unsignedBigInteger('deposit_amount');
            $table->string('cod_location');
            $table->timestamp('cod_at');
            $table->text('purpose_note');
            $table->string('status', 40)->index();
            $table->timestamp('hold_expires_at');
            $table->timestamp('payment_expires_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->text('reject_reason')->nullable();
            $table->string('cancelled_by', 10)->nullable();
            $table->text('cancel_reason')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->string('no_show_party', 10)->nullable();
            $table->string('no_show_photo_path')->nullable();
            // Pembagian uang saat sewa batal atau selesai. Dibaca fitur 9 (refund) dan fitur 4 (saldo pemilik).
            $table->unsignedBigInteger('refund_amount')->nullable();
            $table->unsignedBigInteger('owner_compensation')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rentals');
    }
};
