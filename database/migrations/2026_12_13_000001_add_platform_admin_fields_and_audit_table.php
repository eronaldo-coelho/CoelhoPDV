<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stores', function (Blueprint $table): void {
            $table->decimal('plan_price_override', 10, 2)->nullable();
            $table->timestamp('plan_expires_at')->nullable()->index();
            $table->json('plan_features_override')->nullable();
        });

        Schema::create('platform_admin_audits', function (Blueprint $table): void {
            $table->id();
            $table->string('admin_login', 80)->nullable();
            $table->string('action', 80)->index();
            $table->unsignedBigInteger('store_id')->nullable()->index();
            $table->unsignedBigInteger('user_id')->nullable()->index();
            $table->string('subject_type', 80)->nullable();
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->json('details')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->timestamps();

            $table->index(['subject_type', 'subject_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_admin_audits');

        Schema::table('stores', function (Blueprint $table): void {
            $table->dropIndex(['plan_expires_at']);
            $table->dropColumn(['plan_price_override', 'plan_expires_at', 'plan_features_override']);
        });
    }
};
