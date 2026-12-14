<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (! Schema::hasTable('plans')) {
            return;
        }

        DB::table('plans')->orderBy('id')->get()->each(function (object $plan): void {
            $features = json_decode($plan->features ?? '[]', true);
            if (! is_array($features) || (! in_array('salao', $features, true) && ! in_array('cozinha', $features, true))) {
                return;
            }

            DB::table('plans')->where('id', $plan->id)->update([
                'features' => json_encode(array_values(array_unique([...$features, 'garcom']))),
            ]);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (! Schema::hasTable('plans')) {
            return;
        }

        DB::table('plans')->orderBy('id')->get()->each(function (object $plan): void {
            $features = json_decode($plan->features ?? '[]', true);
            if (! is_array($features)) {
                return;
            }

            DB::table('plans')->where('id', $plan->id)->update([
                'features' => json_encode(array_values(array_diff($features, ['garcom']))),
            ]);
        });
    }
};
