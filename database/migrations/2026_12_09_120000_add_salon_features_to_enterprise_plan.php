<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('plans')) {
            return;
        }

        $plan = DB::table('plans')->where('slug', 'enterprise')->first();

        if (! $plan) {
            return;
        }

        $features = json_decode($plan->features ?? '[]', true);

        if (! is_array($features)) {
            $features = [];
        }

        $features = array_values(array_unique([...$features, 'salao', 'cozinha']));

        DB::table('plans')->where('id', $plan->id)->update([
            'features' => json_encode($features),
        ]);
    }

    public function down(): void
    {
        if (! Schema::hasTable('plans')) {
            return;
        }

        $plan = DB::table('plans')->where('slug', 'enterprise')->first();

        if (! $plan) {
            return;
        }

        $features = json_decode($plan->features ?? '[]', true);

        if (! is_array($features)) {
            return;
        }

        DB::table('plans')->where('id', $plan->id)->update([
            'features' => json_encode(array_values(array_diff($features, ['salao', 'cozinha']))),
        ]);
    }
};
