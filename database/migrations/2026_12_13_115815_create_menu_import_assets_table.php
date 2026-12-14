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
        Schema::create('menu_import_assets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('menu_import_job_id')->constrained()->cascadeOnDelete();
            $table->string('owner_type', 20);
            $table->string('owner_ref', 100);
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->string('path');
            $table->timestamps();

            $table->index(['menu_import_job_id', 'owner_type', 'owner_ref'], 'menu_import_assets_owner_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('menu_import_assets');
    }
};
