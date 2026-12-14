<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('store_fiscal_configs', function (Blueprint $table): void {
            $table->string('issuer_street')->nullable();
            $table->string('issuer_number', 20)->nullable();
            $table->string('issuer_complement')->nullable();
            $table->string('issuer_neighborhood')->nullable();
            $table->string('issuer_city')->nullable();
            $table->string('issuer_postal_code', 9)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('store_fiscal_configs', function (Blueprint $table): void {
            $table->dropColumn([
                'issuer_street',
                'issuer_number',
                'issuer_complement',
                'issuer_neighborhood',
                'issuer_city',
                'issuer_postal_code',
            ]);
        });
    }
};
