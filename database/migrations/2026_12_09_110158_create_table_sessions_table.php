<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('table_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained()->cascadeOnDelete();
            $table->foreignId('restaurant_table_id')->constrained('restaurant_tables')->cascadeOnDelete();
            $table->foreignId('opened_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('waiter_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('party_size')->default(1);
            $table->string('status', 20)->default('open'); // open, settling, closed, cancelled
            $table->string('billing_mode', 20)->default('single'); // single, split (future)
            $table->timestamp('opened_at')->nullable();
            $table->timestamp('settling_at')->nullable();
            $table->timestamp('closed_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            // MySQL/MariaDB compatible partial uniqueness for active sessions
            $table->unsignedBigInteger('active_table_id')->nullable()
                ->storedAs("CASE WHEN status NOT IN ('closed','cancelled') THEN restaurant_table_id ELSE NULL END");
            $table->unique(['store_id', 'active_table_id'], 'table_sessions_active_unique');

            $table->index(['store_id', 'status']);
            $table->index(['restaurant_table_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('table_sessions');
    }
};
