<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reviews', function (Blueprint $table) {
            $table->id();
            // Belum jadi foreign key karena tabel sewa & barang belum tersedia.
            $table->unsignedBigInteger('rental_id');
            $table->unsignedBigInteger('item_id')->nullable()->index();
            $table->foreignId('reviewer_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('reviewee_id')->constrained('users')->cascadeOnDelete();
            $table->string('reviewer_role', 10);
            $table->unsignedTinyInteger('rating');
            $table->text('comment');
            $table->string('image_path')->nullable();
            $table->text('reply')->nullable();
            $table->timestamp('replied_at')->nullable();
            $table->timestamps();

            // Satu ulasan per pihak untuk setiap transaksi.
            $table->unique(['rental_id', 'reviewer_id']);
        });

        Schema::create('review_helpful_votes', function (Blueprint $table) {
            $table->foreignId('review_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->primary(['review_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('review_helpful_votes');
        Schema::dropIfExists('reviews');
    }
};
