<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stores', function (Blueprint $table) {
            $table->decimal('delivery_latitude', 10, 7)->nullable();
            $table->decimal('delivery_longitude', 10, 7)->nullable();
            $table->decimal('delivery_max_radius_km', 8, 2)->default(10.00);
            $table->decimal('delivery_price_per_km', 8, 2)->default(2.00);
            $table->json('delivery_neighborhood_fees')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('stores', function (Blueprint $table) {
            $table->dropColumn([
                'delivery_latitude',
                'delivery_longitude',
                'delivery_max_radius_km',
                'delivery_price_per_km',
                'delivery_neighborhood_fees',
            ]);
        });
    }
};
