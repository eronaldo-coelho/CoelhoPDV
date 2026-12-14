<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('store_fiscal_configs')) {
            return;
        }

        Schema::table('store_fiscal_configs', function (Blueprint $table) {
            $table->unsignedInteger('nfe_serie')->default(1)->after('last_nfe_number');
            $table->date('certificate_expires_at')->nullable()->after('certificate_path');
            $table->string('default_cfop', 10)->nullable()->default('5102')->after('nfe_serie');
            $table->string('default_origem', 2)->nullable()->default('0')->after('default_cfop');
            $table->string('default_csosn_icms', 5)->nullable()->default('102')->after('default_origem');
            $table->string('default_cst_icms', 5)->nullable()->default('00')->after('default_csosn_icms');
            $table->string('default_cst_pis', 5)->nullable()->default('07')->after('default_cst_icms');
            $table->string('default_cst_cofins', 5)->nullable()->default('07')->after('default_cst_pis');
            $table->decimal('default_aliquota_icms', 5, 2)->default(0)->after('default_cst_cofins');
            $table->decimal('default_aliquota_pis', 5, 2)->default(0)->after('default_aliquota_icms');
            $table->decimal('default_aliquota_cofins', 5, 2)->default(0)->after('default_aliquota_pis');
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('store_fiscal_configs')) {
            return;
        }

        Schema::table('store_fiscal_configs', function (Blueprint $table) {
            $table->dropColumn([
                'nfe_serie',
                'certificate_expires_at',
                'default_cfop',
                'default_origem',
                'default_csosn_icms',
                'default_cst_icms',
                'default_cst_pis',
                'default_cst_cofins',
                'default_aliquota_icms',
                'default_aliquota_pis',
                'default_aliquota_cofins',
            ]);
        });
    }
};
