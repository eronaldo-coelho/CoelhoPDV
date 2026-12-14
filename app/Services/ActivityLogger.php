<?php

namespace App\Services;

use App\Models\ActivityLog;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class ActivityLogger
{
    /** @param array<string, mixed>|null $before @param array<string, mixed>|null $after */
    public function record(
        Request $request,
        string $action,
        ?Model $subject,
        string $description,
        ?array $before = null,
        ?array $after = null,
    ): void {
        $user = $request->user();
        if (! $user?->store_id) {
            return;
        }

        ActivityLog::create([
            'store_id' => $user->store_id,
            'actor_id' => $user->id,
            'action' => $action,
            'subject_type' => $subject ? $subject::class : null,
            'subject_id' => $subject ? (string) $subject->getKey() : null,
            'description' => $description,
            'before' => $before,
            'after' => $after,
            'ip_address' => $request->ip(),
        ]);
    }
}
