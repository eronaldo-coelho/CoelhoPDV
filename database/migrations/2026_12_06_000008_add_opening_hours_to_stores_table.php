<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stores', function (Blueprint $table) {
            $table->json('opening_hours')->nullable()->after('accent_color');
            $table->boolean('enforce_opening_hours')->default(false)->after('opening_hours');
        });
    }

    public function down(): void
    {
        Schema::table('stores', function (Blueprint $table) {
            $table->dropColumn(['opening_hours', 'enforce_opening_hours']);
        });
    }
};
