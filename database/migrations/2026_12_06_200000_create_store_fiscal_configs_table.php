<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('store_fiscal_configs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained()->cascadeOnDelete();
            $table->string('cnpj', 18)->nullable();
            $table->string('ie', 20)->nullable();
            $table->string('im', 20)->nullable();
            $table->tinyInteger('crt')->default(1);
            $table->string('uf', 2)->nullable();
            $table->string('municipio_code', 7)->nullable();
            $table->string('regime_tributario', 20)->nullable();
            $table->string('certificate_path')->nullable();
            $table->string('certificate_password_encrypted')->nullable();
            $table->string('csc')->nullable();
            $table->string('csc_id')->nullable();
            $table->string('environment', 10)->nullable();
            $table->string('nfe_model', 2)->nullable();
            $table->integer('last_nfe_number')->default(0);
            $table->unsignedInteger('nfe_serie')->default(1);
            $table->date('certificate_expires_at')->nullable();
            $table->string('default_cfop', 10)->nullable()->default('5102');
            $table->string('default_origem', 2)->nullable()->default('0');
            $table->string('default_csosn_icms', 5)->nullable()->default('102');
            $table->string('default_cst_icms', 5)->nullable()->default('00');
            $table->string('default_cst_pis', 5)->nullable()->default('07');
            $table->string('default_cst_cofins', 5)->nullable()->default('07');
            $table->decimal('default_aliquota_icms', 5, 2)->default(0);
            $table->decimal('default_aliquota_pis', 5, 2)->default(0);
            $table->decimal('default_aliquota_cofins', 5, 2)->default(0);
            $table->timestamps();
            $table->unique('store_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('store_fiscal_configs');
    }
};
