<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('store_fiscal_configs', function (Blueprint $table): void {
            $table->string('environment', 20)->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('store_fiscal_configs', function (Blueprint $table): void {
            $table->string('environment', 11)->nullable()->change();
        });
    }
};
