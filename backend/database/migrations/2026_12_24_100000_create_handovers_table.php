<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Fitur 6: Serah Terima dan Pengembalian.
 *
 * Satu baris per sewa yang sudah dibayar. Data sewa (barang, pihak, tanggal,
 * titik COD, deposit) disalin saat serah terima dibuka, sehingga tabel ini
 * tidak bergantung pada tabel sewa Fitur 7 yang belum ada. Setelah tabel sewa
 * ada, rental_id bisa diberi foreign key.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('handovers', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('rental_id')->unique();
            $table->foreignId('item_id')->nullable()->constrained()->nullOnDelete();
            $table->string('item_name');
            $table->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('renter_id')->constrained('users')->cascadeOnDelete();
            $table->date('start_date');
            $table->date('end_date');
            $table->string('cod_location');
            $table->string('cod_time', 20)->nullable();
            $table->unsignedInteger('deposit_amount');
            // Kelengkapan yang dicek di checklist: [{id, name}]
            $table->json('components');
            $table->char('code', 6);
            $table->string('status', 40)->default('SIAP_COD');
            $table->unsignedInteger('late_days')->nullable();
            $table->text('dispute_reason')->nullable();
            $table->timestamp('picked_up_at')->nullable();
            $table->timestamp('returned_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('disputed_at')->nullable();
            $table->timestamps();

            $table->index('status');
        });

        Schema::create('handover_checklists', function (Blueprint $table) {
            $table->id();
            $table->foreignId('handover_id')->constrained()->cascadeOnDelete();
            $table->string('stage', 10); // pickup | return
            $table->foreignId('filled_by_id')->constrained('users')->cascadeOnDelete();
            // [{component_id, condition: BAIK|RUSAK|HILANG, note}]
            $table->json('entries');
            $table->text('general_note')->nullable();
            $table->timestamps();

            $table->unique(['handover_id', 'stage']);
        });

        Schema::create('handover_photos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('handover_checklist_id')->constrained()->cascadeOnDelete();
            $table->string('path');
            $table->string('original_name');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('handover_photos');
        Schema::dropIfExists('handover_checklists');
        Schema::dropIfExists('handovers');
    }
};
