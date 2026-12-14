<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stores', function (Blueprint $table) {
            $table->boolean('digital_menu_enabled')->default(true)->after('delivery_notification_sound');
            $table->string('digital_menu_slug', 120)->nullable()->unique()->after('digital_menu_enabled');
            $table->string('digital_menu_subdomain', 120)->nullable()->unique()->after('digital_menu_slug');
            $table->string('digital_menu_custom_domain', 255)->nullable()->unique()->after('digital_menu_subdomain');
            $table->string('digital_menu_theme', 40)->default('modern')->after('digital_menu_custom_domain');
            $table->string('digital_menu_primary_color', 20)->default('#2563eb')->after('digital_menu_theme');
            $table->string('digital_menu_secondary_color', 20)->default('#0f172a')->after('digital_menu_primary_color');
            $table->string('digital_menu_background_color', 20)->nullable()->after('digital_menu_secondary_color');
            $table->string('digital_menu_description', 500)->nullable()->after('digital_menu_background_color');
            $table->string('digital_menu_banner_path', 255)->nullable()->after('digital_menu_description');
        });

        // Backfill slugs for existing stores
        $usedSlugs = [];
        $stores = DB::table('stores')->select('id', 'trade_name', 'legal_name')->orderBy('id')->get();
        foreach ($stores as $store) {
            $base = Str::slug($store->trade_name ?: $store->legal_name ?: ('loja-'.$store->id));
            if ($base === '') {
                $base = 'loja-'.$store->id;
            }
            $slug = $base;
            $suffix = 2;
            while (in_array($slug, $usedSlugs, true)) {
                $slug = $base.'-'.$suffix;
                $suffix++;
            }
            $usedSlugs[] = $slug;
            DB::table('stores')->where('id', $store->id)->update(['digital_menu_slug' => $slug]);
        }
    }

    public function down(): void
    {
        Schema::table('stores', function (Blueprint $table) {
            $table->dropColumn([
                'digital_menu_enabled',
                'digital_menu_slug',
                'digital_menu_subdomain',
                'digital_menu_custom_domain',
                'digital_menu_theme',
                'digital_menu_primary_color',
                'digital_menu_secondary_color',
                'digital_menu_background_color',
                'digital_menu_description',
                'digital_menu_banner_path',
            ]);
        });
    }
};
