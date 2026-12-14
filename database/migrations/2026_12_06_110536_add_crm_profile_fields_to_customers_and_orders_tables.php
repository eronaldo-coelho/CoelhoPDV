<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            $table->string('first_name', 100)->nullable();
            $table->string('last_name', 100)->nullable();
            $table->string('secondary_phone', 30)->nullable();
            $table->date('birth_date')->nullable();
            $table->string('gender', 30)->nullable();
            $table->string('photo_path')->nullable();
            $table->string('preferred_name', 100)->nullable();
            $table->string('profession', 120)->nullable();
            $table->string('company', 150)->nullable();
            $table->text('personal_notes')->nullable();
            $table->string('customer_source', 120)->nullable();
            $table->string('referral_name', 150)->nullable();
            $table->string('preferred_service', 80)->nullable();
            $table->string('preferred_payment_method', 30)->nullable();
            $table->string('preferred_order_time', 80)->nullable();
            $table->string('preferred_channel', 30)->nullable();
            $table->text('commercial_notes')->nullable();
            $table->boolean('is_active')->default(true);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();

            $table->index(['store_id', 'phone']);
            $table->index(['store_id', 'document']);
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->json('delivery_address_snapshot')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn('delivery_address_snapshot');
        });

        Schema::table('customers', function (Blueprint $table) {
            $table->dropIndex(['store_id', 'phone']);
            $table->dropIndex(['store_id', 'document']);
            $table->dropConstrainedForeignId('created_by');
            $table->dropColumn([
                'first_name',
                'last_name',
                'secondary_phone',
                'birth_date',
                'gender',
                'photo_path',
                'preferred_name',
                'profession',
                'company',
                'personal_notes',
                'customer_source',
                'referral_name',
                'preferred_service',
                'preferred_payment_method',
                'preferred_order_time',
                'preferred_channel',
                'commercial_notes',
                'is_active',
            ]);
        });
    }
};
