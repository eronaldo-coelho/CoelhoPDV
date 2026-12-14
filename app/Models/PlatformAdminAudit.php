<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PlatformAdminAudit extends Model
{
    protected $fillable = [
        'admin_login',
        'action',
        'store_id',
        'user_id',
        'subject_type',
        'subject_id',
        'details',
        'ip_address',
        'user_agent',
    ];

    protected function casts(): array
    {
        return [
            'details' => 'array',
        ];
    }
}
