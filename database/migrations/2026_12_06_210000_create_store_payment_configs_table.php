<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('store_payment_configs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained()->cascadeOnDelete();
            $table->string('provider', 30)->default('asaas'); // asaas, mercadopago, manual
            $table->string('asaas_account_id')->nullable();
            $table->string('asaas_wallet_id')->nullable();
            $table->text('asaas_api_key')->nullable(); // encrypted
            $table->string('asaas_webhook_token')->nullable();
            $table->boolean('is_active')->default(false);
            $table->timestamps();

            $table->unique(['store_id', 'provider']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('store_payment_configs');
    }
};
