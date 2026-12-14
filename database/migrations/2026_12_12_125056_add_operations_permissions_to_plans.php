<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        foreach (DB::table('plans')->get(['id', 'features']) as $plan) {
            $features = json_decode((string) $plan->features, true) ?: [];
            $additional = [];

            if (in_array('delivery', $features, true)) {
                $additional[] = 'delivery.drivers';
            }
            if (in_array('pdv', $features, true) || in_array('caixa', $features, true)) {
                $additional[] = 'sales.history';
            }
            if (in_array('inventory', $features, true)) {
                $additional[] = 'purchasing';
            }
            if (in_array('settings.users', $features, true)) {
                $additional[] = 'activity.logs';
            }

            DB::table('plans')->where('id', $plan->id)->update([
                'features' => json_encode(array_values(array_unique([...$features, ...$additional]))),
            ]);
        }
    }

    public function down(): void
    {
        foreach (DB::table('plans')->get(['id', 'features']) as $plan) {
            $features = json_decode((string) $plan->features, true) ?: [];
            DB::table('plans')->where('id', $plan->id)->update([
                'features' => json_encode(array_values(array_diff($features, ['delivery.drivers', 'sales.history', 'purchasing', 'activity.logs']))),
            ]);
        }
    }
};
