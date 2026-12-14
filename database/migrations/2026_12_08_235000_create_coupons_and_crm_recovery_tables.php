<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('coupons', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained()->cascadeOnDelete();
            $table->string('code', 40);
            $table->string('name', 120)->nullable();
            $table->text('description')->nullable();
            $table->string('discount_type', 20)->default('percentage'); // percentage | fixed
            $table->decimal('discount_value', 10, 2);
            $table->decimal('max_discount_amount', 10, 2)->nullable();
            $table->decimal('min_order_value', 10, 2)->nullable();
            $table->unsignedInteger('max_uses')->nullable();
            $table->unsignedInteger('max_uses_per_customer')->nullable();
            $table->unsignedInteger('used_count')->default(0);
            $table->boolean('first_order_only')->default(false);
            $table->string('applicable_channels', 20)->default('all'); // all | pdv | delivery
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['store_id', 'code']);
            $table->index(['store_id', 'is_active']);
        });

        Schema::create('coupon_redemptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained()->cascadeOnDelete();
            $table->foreignId('coupon_id')->constrained()->cascadeOnDelete();
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('customer_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('discount_amount', 10, 2);
            $table->decimal('order_subtotal', 10, 2);
            $table->timestamp('redeemed_at');
            $table->timestamps();

            $table->index(['coupon_id', 'customer_id']);
        });

        Schema::create('crm_recovery_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_id')->constrained()->cascadeOnDelete();
            $table->foreignId('customer_id')->constrained()->cascadeOnDelete();
            $table->foreignId('coupon_id')->nullable()->constrained()->nullOnDelete();
            $table->string('coupon_code', 40)->nullable();
            $table->unsignedInteger('days_inactive')->default(0);
            $table->string('phone', 30);
            $table->text('message');
            $table->string('status', 20)->default('sent'); // sent | failed
            $table->string('error_message', 255)->nullable();
            $table->foreignId('sent_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('sent_at');
            $table->timestamps();

            $table->index(['store_id', 'customer_id', 'sent_at']);
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->foreignId('coupon_id')->nullable()->after('discount')->constrained('coupons')->nullOnDelete();
            $table->string('coupon_code', 40)->nullable()->after('coupon_id');
        });

        // Grant 'coupons' permission to existing plans & roles that already have 'customers' or 'pdv'
        if (Schema::hasTable('plans')) {
            DB::table('plans')->get()->each(function ($plan) {
                $features = json_decode($plan->features ?? '[]', true);
                if (is_array($features) && ! in_array('coupons', $features, true)) {
                    if (in_array('customers', $features, true) || in_array('pdv', $features, true)) {
                        $features[] = 'coupons';
                        DB::table('plans')->where('id', $plan->id)->update([
                            'features' => json_encode(array_values($features)),
                        ]);
                    }
                }
            });
        }

        if (Schema::hasTable('roles')) {
            DB::table('roles')->get()->each(function ($role) {
                $permissions = json_decode($role->permissions ?? '[]', true);
                if (is_array($permissions) && ! in_array('coupons', $permissions, true)) {
                    if ($role->is_admin || in_array('customers', $permissions, true)) {
                        $permissions[] = 'coupons';
                        DB::table('roles')->where('id', $role->id)->update([
                            'permissions' => json_encode(array_values($permissions)),
                        ]);
                    }
                }
            });
        }
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropConstrainedForeignId('coupon_id');
            $table->dropColumn('coupon_code');
        });

        Schema::dropIfExists('crm_recovery_logs');
        Schema::dropIfExists('coupon_redemptions');
        Schema::dropIfExists('coupons');
    }
};
