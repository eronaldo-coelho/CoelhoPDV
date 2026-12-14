<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stores', function (Blueprint $table) {
            $table->boolean('whatsapp_bot_enabled')->default(false)->after('is_active');
            $table->string('whatsapp_bot_name')->default('Atendente')->after('whatsapp_bot_enabled');
            $table->text('whatsapp_bot_instructions')->nullable()->after('whatsapp_bot_name');
            $table->string('whatsapp_session_hash', 64)->nullable()->index()->after('whatsapp_bot_instructions');
        });
    }

    public function down(): void
    {
        Schema::table('stores', function (Blueprint $table) {
            $table->dropColumn([
                'whatsapp_bot_enabled',
                'whatsapp_bot_name',
                'whatsapp_bot_instructions',
                'whatsapp_session_hash',
            ]);
        });
    }
};
