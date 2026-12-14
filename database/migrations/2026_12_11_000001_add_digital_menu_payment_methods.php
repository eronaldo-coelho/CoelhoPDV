<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('store_payment_configs', function (Blueprint $table) {
            $table->boolean('pix_enabled')->default(true)->after('is_active');
            $table->boolean('debit_enabled')->default(false)->after('pix_enabled');
            $table->boolean('credit_enabled')->default(false)->after('debit_enabled');
            $table->boolean('cash_enabled')->default(true)->after('credit_enabled');
            $table->boolean('digital_menu_auto_charge')->default(false)->after('cash_enabled');
            $table->decimal('credit_min_amount', 10, 2)->default(5)->after('digital_menu_auto_charge');
            $table->unsignedTinyInteger('credit_max_installments')->default(1)->after('credit_min_amount');
            $table->decimal('credit_interest_percent', 5, 2)->default(0)->after('credit_max_installments');
            $table->string('mp_public_key')->nullable()->after('mp_access_token');
        });
    }

    public function down(): void
    {
        Schema::table('store_payment_configs', function (Blueprint $table) {
            $table->dropColumn([
                'pix_enabled',
                'debit_enabled',
                'credit_enabled',
                'cash_enabled',
                'digital_menu_auto_charge',
                'credit_min_amount',
                'credit_max_installments',
                'credit_interest_percent',
                'mp_public_key',
            ]);
        });
    }
};
