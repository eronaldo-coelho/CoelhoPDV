<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        foreach (DB::table('plans')->get(['id', 'features']) as $plan) {
            $features = json_decode($plan->features ?? '[]', true);
            if (! is_array($features)) {
                $features = [];
            }

            DB::table('plans')->where('id', $plan->id)->update([
                'features' => json_encode(array_values(array_unique([...$features, 'settings.payments']))),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        foreach (DB::table('plans')->get(['id', 'features']) as $plan) {
            $features = json_decode($plan->features ?? '[]', true);
            if (! is_array($features)) {
                continue;
            }

            DB::table('plans')->where('id', $plan->id)->update([
                'features' => json_encode(array_values(array_filter(
                    $features,
                    fn (mixed $feature): bool => $feature !== 'settings.payments'
                ))),
                'updated_at' => now(),
            ]);
        }
    }
};
