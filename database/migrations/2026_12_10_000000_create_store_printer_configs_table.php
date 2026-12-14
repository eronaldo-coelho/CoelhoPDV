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
        Schema::create('store_printer_configs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained()->cascadeOnDelete();
            $table->string('pdv_printer')->nullable();          // Impressora térmica do PDV (balcão)
            $table->string('delivery_printer')->nullable();     // Impressora térmica do Delivery
            $table->string('kitchen_printer')->nullable();      // Impressora térmica de Comanda/Mesas (cozinha)
            $table->string('paper_width')->default('80mm');     // Largura do papel térmico (58mm ou 80mm)
            $table->timestamps();

            $table->unique(['store_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('store_printer_configs');
    }
};
