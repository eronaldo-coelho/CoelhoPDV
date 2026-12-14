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
        $this->updateJsonColumn('roles', 'permissions', ['digital_menu.settings', 'digital_menu.banners']);
        $this->updateJsonColumn('plans', 'features', ['digital_menu.settings', 'digital_menu.banners']);
        $this->updateJsonColumn('stores', 'plan_features_override', ['digital_menu.settings', 'digital_menu.banners']);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        $this->removeJsonValues('roles', 'permissions', ['digital_menu.settings', 'digital_menu.banners']);
        $this->removeJsonValues('plans', 'features', ['digital_menu.settings', 'digital_menu.banners']);
        $this->removeJsonValues('stores', 'plan_features_override', ['digital_menu.settings', 'digital_menu.banners']);
    }

    private function updateJsonColumn(string $table, string $column, array $newPermissions): void
    {
        if (! Schema::hasTable($table) || ! Schema::hasColumn($table, $column)) {
            return;
        }

        foreach (DB::table($table)->get(['id', $column]) as $record) {
            $permissions = json_decode($record->{$column} ?? '[]', true);
            if (! is_array($permissions) || ! in_array('settings.store', $permissions, true)) {
                continue;
            }

            DB::table($table)->where('id', $record->id)->update([
                $column => json_encode(array_values(array_unique([...$permissions, ...$newPermissions]))),
            ]);
        }
    }

    private function removeJsonValues(string $table, string $column, array $permissionsToRemove): void
    {
        if (! Schema::hasTable($table) || ! Schema::hasColumn($table, $column)) {
            return;
        }

        foreach (DB::table($table)->get(['id', $column]) as $record) {
            $permissions = json_decode($record->{$column} ?? '[]', true);
            if (! is_array($permissions)) {
                continue;
            }

            DB::table($table)->where('id', $record->id)->update([
                $column => json_encode(array_values(array_diff($permissions, $permissionsToRemove))),
            ]);
        }
    }
};
