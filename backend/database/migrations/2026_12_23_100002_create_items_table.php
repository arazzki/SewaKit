<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Barang yang disewakan. Fitur 3 (Kelola Barang) menulis ke tabel ini,
 * Fitur 5 (Katalog dan Pencarian) membacanya.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('items', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('sku', 32)->unique();
            $table->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('category_id')->constrained()->restrictOnDelete();
            $table->string('name');
            $table->text('description');
            $table->unsignedInteger('price_per_day');
            $table->unsignedInteger('deposit');
            $table->string('cod_location');
            $table->string('condition', 20);
            $table->unsignedSmallInteger('units_available')->default(1);
            $table->string('image_url', 2048)->nullable();
            $table->json('specs')->nullable();
            // Ringkasan dari Fitur 11 (Rating dan Ulasan), disimpan agar katalog cepat diurutkan.
            $table->decimal('rating', 2, 1)->nullable();
            $table->unsignedInteger('completed_rentals')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['is_active', 'category_id']);
            $table->index('price_per_day');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('items');
    }
};
