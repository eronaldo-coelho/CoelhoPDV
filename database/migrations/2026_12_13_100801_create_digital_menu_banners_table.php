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
        Schema::create('digital_menu_banners', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained()->cascadeOnDelete();
            $table->string('title', 120);
            $table->string('image_path');
            $table->string('source_image_path')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->string('action_type', 20)->default('none');
            $table->foreignId('target_product_id')->nullable()->constrained('products')->nullOnDelete();
            $table->foreignId('target_category_id')->nullable()->constrained('categories')->nullOnDelete();
            $table->string('target_url', 2048)->nullable();
            $table->string('whatsapp_number', 30)->nullable();
            $table->string('phone_number', 30)->nullable();
            $table->string('action_label', 80)->nullable();
            $table->string('whatsapp_message', 500)->nullable();
            $table->string('display_device', 10)->default('all');
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->json('design_config')->nullable();
            $table->timestamps();

            $table->index(['store_id', 'is_active', 'sort_order']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('digital_menu_banners');
    }
};
