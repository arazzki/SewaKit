<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rentals', function (Blueprint $table) {
            // Lewat dari sini tanpa bantahan, laporan tidak hadir dianggap benar.
            $table->timestamp('no_show_deadline_at')->nullable();
            // Terisi berarti uangnya menunggu keputusan Admin.
            $table->timestamp('no_show_disputed_at')->nullable();
            $table->text('no_show_objection')->nullable();
            $table->text('no_show_resolution_note')->nullable();
            $table->foreignId('no_show_resolved_by_id')->nullable()->constrained('users')->nullOnDelete();
        });

        Schema::table('handovers', function (Blueprint $table) {
            $table->timestamp('return_claimed_at')->nullable();
            $table->timestamp('return_claim_denied_at')->nullable();
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->string('xendit_refund_id')->nullable();
            $table->unsignedInteger('refund_retries')->default(0);
            // Diisi kalau Admin mengembalikan uangnya di luar Xendit.
            $table->text('refund_note')->nullable();
            $table->foreignId('refund_handled_by_id')->nullable()->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('refund_handled_by_id');
            $table->dropColumn(['xendit_refund_id', 'refund_retries', 'refund_note']);
        });
        Schema::table('handovers', function (Blueprint $table) {
            $table->dropColumn(['return_claimed_at', 'return_claim_denied_at']);
        });
        Schema::table('rentals', function (Blueprint $table) {
            $table->dropConstrainedForeignId('no_show_resolved_by_id');
            $table->dropColumn(['no_show_deadline_at', 'no_show_disputed_at', 'no_show_objection', 'no_show_resolution_note']);
        });
    }
};
