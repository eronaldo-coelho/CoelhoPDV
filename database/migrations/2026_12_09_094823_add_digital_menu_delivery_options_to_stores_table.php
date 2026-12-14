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
        Schema::table('stores', function (Blueprint $table) {
            $table->boolean('digital_menu_cash_enabled')->default(true);
            $table->boolean('digital_menu_show_delivery_time')->default(false);
            $table->unsignedSmallInteger('digital_menu_preparation_minutes')->default(30);
            $table->unsignedSmallInteger('digital_menu_delivery_minutes_per_km')->default(5);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('stores', function (Blueprint $table) {
            $table->dropColumn([
                'digital_menu_cash_enabled',
                'digital_menu_show_delivery_time',
                'digital_menu_preparation_minutes',
                'digital_menu_delivery_minutes_per_km',
            ]);
        });
    }
};
