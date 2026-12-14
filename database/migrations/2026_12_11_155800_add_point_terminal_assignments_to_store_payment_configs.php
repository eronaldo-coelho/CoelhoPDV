<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('store_payment_configs', function (Blueprint $table): void {
            $table->json('point_terminal_assignments')->nullable()->after('credit_interest_percent');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('store_payment_configs', function (Blueprint $table): void {
            $table->dropColumn('point_terminal_assignments');
        });
    }
};
