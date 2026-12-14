<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stores', function (Blueprint $table) {
            $table->id();
            $table->string('document_type', 10)->default('cnpj'); // 'cpf' or 'cnpj'
            $table->string('document_number', 20)->unique();
            $table->string('legal_name'); // Nome Completo (CPF) ou Razão Social (CNPJ)
            $table->string('trade_name')->nullable(); // Nome Fantasia / Nome da Loja
            $table->string('phone', 30)->nullable();
            $table->string('email')->nullable();
            $table->string('address')->nullable();
            $table->string('logo_path')->nullable();
            $table->string('primary_color', 20)->default('#2563eb');
            $table->string('background_color', 20)->default('#f8fafc');
            $table->string('sidebar_color', 20)->default('#0f172a');
            $table->string('accent_color', 20)->default('#10b981');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('store_id')->nullable()->after('id')->constrained('stores')->cascadeOnDelete();
            $table->string('role', 20)->default('owner')->after('email');
        });

        $tables = ['categories', 'products', 'customers', 'orders', 'stock_movements'];
        foreach ($tables as $tableName) {
            Schema::table($tableName, function (Blueprint $table) {
                $table->foreignId('store_id')->nullable()->after('id')->constrained('stores')->cascadeOnDelete();
            });
        }
    }

    public function down(): void
    {
        $tables = ['stock_movements', 'orders', 'customers', 'products', 'categories'];
        foreach ($tables as $tableName) {
            Schema::table($tableName, function (Blueprint $table) {
                $table->dropConstrainedForeignId('store_id');
            });
        }

        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('store_id');
            $table->dropColumn('role');
        });

        Schema::dropIfExists('stores');
    }
};
