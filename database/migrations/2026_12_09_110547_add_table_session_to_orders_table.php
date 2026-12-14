<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->foreignId('table_session_id')->nullable()->after('store_id')
                ->constrained('table_sessions')->nullOnDelete();
            $table->string('channel', 20)->default('pdv')->change();

            $table->index(['store_id', 'channel', 'status']);
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropIndex(['store_id', 'channel', 'status']);
            $table->dropConstrainedForeignId('table_session_id');
        });
    }
};
