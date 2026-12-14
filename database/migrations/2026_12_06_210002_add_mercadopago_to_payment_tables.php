<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('store_payment_configs', function (Blueprint $table) {
            $table->string('mp_user_id')->nullable()->after('asaas_webhook_token');
            $table->text('mp_access_token')->nullable()->after('mp_user_id');
            $table->text('mp_refresh_token')->nullable()->after('mp_access_token');
            $table->timestamp('mp_token_expires_at')->nullable()->after('mp_refresh_token');
        });

        Schema::table('payment_transactions', function (Blueprint $table) {
            $table->string('external_payment_id')->nullable()->after('asaas_payment_id');
            $table->unique(['provider', 'external_payment_id'], 'payment_tx_provider_external_unique');
        });
    }

    public function down(): void
    {
        Schema::table('payment_transactions', function (Blueprint $table) {
            $table->dropUnique('payment_tx_provider_external_unique');
            $table->dropColumn('external_payment_id');
        });

        Schema::table('store_payment_configs', function (Blueprint $table) {
            $table->dropColumn([
                'mp_user_id',
                'mp_access_token',
                'mp_refresh_token',
                'mp_token_expires_at',
            ]);
        });
    }
};
