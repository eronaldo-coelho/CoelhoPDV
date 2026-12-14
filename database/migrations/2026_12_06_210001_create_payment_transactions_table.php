<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payment_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained()->cascadeOnDelete();
            $table->foreignId('order_id')->nullable()->constrained('orders')->nullOnDelete();
            $table->string('channel', 20)->default('pdv'); // pdv, delivery
            $table->string('provider', 30)->default('asaas');
            $table->string('billing_type', 30)->default('PIX'); // PIX, CREDIT_CARD, DEBIT_CARD
            $table->string('asaas_payment_id')->nullable()->unique();
            $table->decimal('amount', 10, 2);
            $table->string('status', 30)->default('PENDING'); // PENDING, PAID, CANCELLED, EXPIRED
            $table->longText('pix_qr_code_base64')->nullable();
            $table->text('pix_copy_paste')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamps();

            $table->index(['store_id', 'status']);
            $table->index(['order_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_transactions');
    }
};
