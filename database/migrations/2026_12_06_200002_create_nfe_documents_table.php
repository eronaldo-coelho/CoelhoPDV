<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('nfe_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained()->cascadeOnDelete();
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->string('model', 2)->nullable();
            $table->integer('number')->nullable();
            $table->string('series', 3)->nullable();
            $table->string('access_key', 44)->nullable()->unique();
            $table->string('protocol', 15)->nullable();
            $table->string('status', 20)->nullable();
            $table->text('xml')->nullable();
            $table->text('xml_authorized')->nullable();
            $table->string('pdf_path')->nullable();
            $table->string('receipt_type', 20)->nullable();
            $table->decimal('total', 12, 2)->nullable();
            $table->text('error_message')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('nfe_documents');
    }
};
